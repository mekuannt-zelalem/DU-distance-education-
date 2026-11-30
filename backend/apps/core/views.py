from django.http import JsonResponse
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny

@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    return JsonResponse({
        "success": True,
        "message": "DU-DEMS API is running.",
        "system": "Dilla University Distance Education Management System",
        "timestamp": timezone.now().isoformat(),
    })
