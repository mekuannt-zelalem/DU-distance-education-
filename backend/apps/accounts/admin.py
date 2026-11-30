from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("DU-DEMS profile", {"fields": ("role", "phone_number", "is_verified")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("DU-DEMS profile", {"fields": ("role", "phone_number", "is_verified")}),)
    list_display = ("username", "email", "first_name", "last_name", "role", "is_active")
    list_filter = ("role", "is_active", "is_verified")
