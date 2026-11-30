from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import ADMIN_ROLES, IsAdminRole, user_has_role

from .models import AuthToken
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSummarySerializer,
)
from .throttles import AuthRateThrottle, LoginAccountThrottle

User = get_user_model()


class TokenLoginView(APIView):
    permission_classes = [AllowAny]
    # Per-IP plus per-account throttling (OWASP A07).
    throttle_classes = [AuthRateThrottle, LoginAccountThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        _, raw_token = AuthToken.issue_for_user(user)
        log_audit(actor=user, action="LOGIN", target_model="User", target_id=user.pk, request=request)
        return Response(
            {
                "access": raw_token,
                "token": raw_token,
                "role": user.get_role_display(),
                "roleCode": user.role,
                "name": user.get_full_name() or user.username,
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class TokenLogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if isinstance(request.auth, AuthToken):
            request.auth.is_revoked = True
            request.auth.save(update_fields=["is_revoked"])
        else:
            AuthToken.objects.filter(user=request.user, is_revoked=False).update(is_revoked=True)
        return Response({"detail": "Signed out."}, status=status.HTTP_200_OK)


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        _, raw_token = AuthToken.issue_for_user(user)
        log_audit(actor=user, action="REGISTER", target_model="User", target_id=user.pk, request=request)
        return Response(
            {
                "access": raw_token,
                "token": raw_token,
                "role": user.get_role_display(),
                "roleCode": user.role,
                "name": user.get_full_name() or user.username,
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSummarySerializer(request.user).data)

    def patch(self, request):
        serializer = UserSummarySerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?uid={uid}&token={token}"
            send_mail(
                subject="DU-DEMS password reset",
                message=(
                    f"Hello {user.get_full_name() or user.username},\n\n"
                    "A password reset was requested for your DU-DEMS account. "
                    f"Open this link to choose a new password:\n\n{reset_url}\n\n"
                    "If you did not request this, you can ignore this email."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            log_audit(actor=user, action="PASSWORD_RESET_REQUEST", target_model="User", target_id=user.pk, request=request)
        return Response(
            {"detail": "If an account exists for that email, a reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        AuthToken.objects.filter(user=user, is_revoked=False).update(is_revoked=True)
        log_audit(actor=user, action="PASSWORD_RESET", target_model="User", target_id=user.pk, request=request)
        return Response({"detail": "Password updated. You can sign in with your new password."})


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        AuthToken.objects.filter(user=request.user, is_revoked=False).update(is_revoked=True)
        log_audit(actor=request.user, action="CHANGE_PASSWORD", target_model="User", target_id=request.user.pk, request=request)
        return Response({"detail": "Password updated. Please sign in again."})


class UserManagementViewSet(ModelViewSet):
    serializer_class = UserSummarySerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        # Reads are open to any signed-in user (scoped below); only admins may
        # create/update/delete accounts (OWASP A01 Broken Access Control).
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsAdminRole()]
        return [IsAuthenticated()]

    def get_queryset(self):
        if not user_has_role(self.request.user, ADMIN_ROLES):
            return User.objects.filter(pk=self.request.user.pk)
        return User.objects.all().order_by("id")
