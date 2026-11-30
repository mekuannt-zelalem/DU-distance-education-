from django.db.models import Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import (
    FINANCE_ROLES,
    IsFinanceOfficerOrAdmin,
    IsFinanceOrAdminOrReadOnly,
    user_has_role,
)

from . import gateways
from .models import Invoice, Payment
from .serializers import InvoiceSerializer, InvoiceWriteSerializer, PaymentSerializer


class InvoiceViewSet(ModelViewSet):
    permission_classes = [IsAuthenticated, IsFinanceOrAdminOrReadOnly]

    def get_queryset(self):
        qs = Invoice.objects.select_related("student")
        if user_has_role(self.request.user, FINANCE_ROLES):
            return qs
        return qs.filter(student__user=self.request.user)

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return InvoiceWriteSerializer
        return InvoiceSerializer

    def create(self, request, *args, **kwargs):
        serializer = InvoiceWriteSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        invoice = serializer.save()
        log_audit(
            actor=request.user,
            action="CREATE_INVOICE",
            target_model="Invoice",
            target_id=invoice.pk,
            details={"invoice_number": invoice.invoice_number, "amount": str(invoice.amount)},
            request=request,
        )
        return Response(InvoiceSerializer(invoice).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = InvoiceWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        invoice = serializer.save()
        return Response(InvoiceSerializer(invoice).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = InvoiceWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        invoice = serializer.save()
        return Response(InvoiceSerializer(invoice).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsFinanceOfficerOrAdmin])
    def verify(self, request, pk=None):
        invoice = self.get_object()
        invoice.status = Invoice.Status.VERIFIED
        invoice.save(update_fields=["status"])
        log_audit(
            actor=request.user,
            action="VERIFY_INVOICE",
            target_model="Invoice",
            target_id=invoice.pk,
            details={"invoice_number": invoice.invoice_number},
            request=request,
        )
        return Response(InvoiceSerializer(invoice).data)


class PaymentViewSet(ModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Payment.objects.select_related("invoice", "student")
        if user_has_role(self.request.user, FINANCE_ROLES):
            return qs
        return qs.filter(student__user=self.request.user)

    def perform_create(self, serializer):
        student = serializer.validated_data.get("student")
        if not user_has_role(self.request.user, FINANCE_ROLES):
            own_student = getattr(self.request.user, "student_profile", None)
            if not own_student or (student and student.pk != own_student.pk):
                raise PermissionDenied("Students may only submit payments for their own invoices.")
            student = own_student
        if not student:
            raise PermissionDenied("A student must be specified for this payment.")
        payment = serializer.save(student=student)
        log_audit(
            actor=self.request.user,
            action="SUBMIT_PAYMENT",
            target_model="Payment",
            target_id=payment.pk,
            details={"reference": payment.reference_number, "amount": str(payment.amount)},
            request=self.request,
        )

    @action(detail=False, methods=["post"], url_path="initiate")
    def initiate(self, request):
        """Start a payment for an invoice via the configured gateway or manual capture."""
        invoice_id = request.data.get("invoice") or request.data.get("invoiceId")
        invoice = Invoice.objects.select_related("student").filter(pk=invoice_id).first()
        if not invoice:
            return Response({"detail": "Invoice not found."}, status=status.HTTP_404_NOT_FOUND)

        student = invoice.student
        if not user_has_role(request.user, FINANCE_ROLES):
            own_student = getattr(request.user, "student_profile", None)
            if not own_student or student.pk != own_student.pk:
                raise PermissionDenied("You can only pay your own invoices.")

        method = str(
            request.data.get("paymentMethod") or request.data.get("payment_method") or Payment.Method.MOBILE_MONEY
        ).strip().upper()
        if method not in Payment.Method.values:
            return Response(
                {"paymentMethod": f"Invalid payment method '{method}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reference = str(request.data.get("referenceNumber") or request.data.get("reference_number") or "").strip()
        notes = str(request.data.get("notes") or "")[:255]

        checkout_url = None
        gateway = gateways.gateway_name()
        if gateways.is_configured():
            reference = reference or gateways.new_reference()
            try:
                checkout_url = gateways.initialize(
                    amount=invoice.amount,
                    email=student.email or "",
                    reference=reference,
                    description=f"{invoice.invoice_number} · {invoice.description}",
                    first_name=student.full_name.split(" ")[0] if student.full_name else "",
                    last_name=student.full_name.split(" ")[-1] if len(student.full_name.split(" ")) > 1 else "",
                )
            except gateways.GatewayUnavailable as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        elif not reference:
            return Response(
                {"referenceNumber": "Enter the payment reference from your bank or mobile money receipt."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if Payment.objects.filter(reference_number=reference).exists():
            return Response(
                {"referenceNumber": "This reference number has already been submitted."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = Payment.objects.create(
            invoice=invoice,
            student=student,
            amount=invoice.amount,
            payment_method=method,
            reference_number=reference,
            notes=notes,
        )
        log_audit(
            actor=request.user,
            action="INITIATE_PAYMENT",
            target_model="Payment",
            target_id=payment.pk,
            details={"reference": reference, "gateway": gateway},
            request=request,
        )
        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "gateway": gateway,
                "checkoutUrl": checkout_url,
                "manual": checkout_url is None,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsFinanceOfficerOrAdmin])
    def verify(self, request, pk=None):
        payment = self.get_object()
        payment.status = Payment.Status.VERIFIED
        payment.verified_by = request.user
        payment.verified_at = timezone.now()
        payment.save(update_fields=["status", "verified_by", "verified_at"])

        paid_total = (
            payment.invoice.payments.filter(status=Payment.Status.VERIFIED).aggregate(total=Sum("amount"))["total"]
            or 0
        )
        if paid_total >= payment.invoice.amount:
            payment.invoice.status = Invoice.Status.VERIFIED
            payment.invoice.save(update_fields=["status"])

        log_audit(
            actor=request.user,
            action="VERIFY_PAYMENT",
            target_model="Payment",
            target_id=payment.pk,
            details={"reference": payment.reference_number, "invoice_id": payment.invoice_id},
            request=request,
        )
        return Response(PaymentSerializer(payment).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsFinanceOfficerOrAdmin])
    def reject(self, request, pk=None):
        payment = self.get_object()
        payment.status = Payment.Status.REJECTED
        payment.verified_by = request.user
        payment.verified_at = timezone.now()
        if request.data.get("notes"):
            payment.notes = str(request.data["notes"])[:255]
        payment.save(update_fields=["status", "verified_by", "verified_at", "notes"])
        log_audit(
            actor=request.user,
            action="REJECT_PAYMENT",
            target_model="Payment",
            target_id=payment.pk,
            details={"reference": payment.reference_number},
            request=request,
        )
        return Response(PaymentSerializer(payment).data)
