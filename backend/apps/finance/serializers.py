from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from apps.core.utils import resolve_student

from .models import Invoice, Payment


class InvoiceSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    invoiceNumber = serializers.CharField(source="invoice_number", read_only=True)
    studentId = serializers.CharField(source="student.student_id", read_only=True)
    student = serializers.CharField(source="student.full_name", read_only=True)
    amount = serializers.FloatField(read_only=True)
    issued = serializers.SerializerMethodField()
    due = serializers.SerializerMethodField()
    issuedDate = serializers.DateField(source="issued_date", read_only=True)
    dueDate = serializers.DateField(source="due_date", read_only=True)
    status = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "invoiceNumber",
            "student",
            "studentId",
            "description",
            "amount",
            "issued",
            "due",
            "issuedDate",
            "dueDate",
            "status",
        ]

    def get_id(self, obj: Invoice) -> str:
        return str(obj.pk)

    def get_issued(self, obj: Invoice) -> str:
        return obj.issued_date.strftime("%b %d, %Y")

    def get_due(self, obj: Invoice) -> str:
        return obj.due_date.strftime("%b %d, %Y")


class InvoiceWriteSerializer(serializers.Serializer):
    student = serializers.CharField(required=False)
    studentId = serializers.CharField(required=False)
    studentCode = serializers.CharField(required=False)
    invoiceNumber = serializers.CharField(max_length=32, required=False, allow_blank=True)
    description = serializers.CharField(max_length=255, required=False)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"), required=False)
    issuedDate = serializers.DateField(required=False)
    dueDate = serializers.DateField(required=False)
    status = serializers.CharField(required=False)

    STATUS_MAP = {
        "PENDING": Invoice.Status.PENDING,
        "VERIFIED": Invoice.Status.VERIFIED,
        "OVERDUE": Invoice.Status.OVERDUE,
    }

    def validate(self, attrs):
        is_create = self.instance is None
        if any(k in attrs for k in ("student", "studentId", "studentCode")) or is_create:
            student = resolve_student(
                student_id=attrs.get("studentId"),
                student=attrs.get("student"),
                student_code=attrs.get("studentCode"),
            )
            if not student:
                raise serializers.ValidationError({"student": "Valid student is required."})
            attrs["_student"] = student
        if is_create and not attrs.get("description"):
            raise serializers.ValidationError({"description": "Invoice description is required."})
        if is_create and attrs.get("amount") is None:
            raise serializers.ValidationError({"amount": "Amount is required."})
        if "status" in attrs:
            key = attrs["status"].strip().upper()
            if key not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[key]
        return attrs

    def create(self, validated_data):
        issued = validated_data.get("issuedDate") or timezone.localdate()
        due = validated_data.get("dueDate") or (issued + timedelta(days=14))
        return Invoice.objects.create(
            invoice_number=validated_data.get("invoiceNumber", ""),
            student=validated_data["_student"],
            description=validated_data["description"].strip(),
            amount=validated_data["amount"],
            issued_date=issued,
            due_date=due,
            status=validated_data.get("_status", Invoice.Status.PENDING),
            created_by=self.context.get("user"),
        )

    def update(self, instance: Invoice, validated_data):
        if "_student" in validated_data:
            instance.student = validated_data["_student"]
        if "description" in validated_data:
            instance.description = validated_data["description"].strip()
        if "amount" in validated_data:
            instance.amount = validated_data["amount"]
        if "issuedDate" in validated_data:
            instance.issued_date = validated_data["issuedDate"]
        if "dueDate" in validated_data:
            instance.due_date = validated_data["dueDate"]
        if "_status" in validated_data:
            instance.status = validated_data["_status"]
        instance.save()
        return instance


class PaymentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    invoice_number = serializers.CharField(source="invoice.invoice_number", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "invoice",
            "invoice_number",
            "student",
            "student_name",
            "amount",
            "payment_method",
            "reference_number",
            "status",
            "notes",
            "verified_at",
            "created_at",
        ]
        read_only_fields = ["status", "verified_at", "created_at"]
        extra_kwargs = {
            # Students submit payments for their own invoices; the view infers
            # the student from the authenticated user when it is omitted.
            "student": {"required": False},
        }
