from rest_framework.permissions import SAFE_METHODS, BasePermission

ADMIN_ROLES = {"SUPER_ADMIN", "COORDINATOR"}
ACADEMIC_STAFF_ROLES = {"SUPER_ADMIN", "COORDINATOR", "DEPARTMENT_HEAD", "INSTRUCTOR"}
REGISTRAR_ROLES = {"SUPER_ADMIN", "COORDINATOR", "REGISTRAR"}
FINANCE_ROLES = {"SUPER_ADMIN", "COORDINATOR", "FINANCE"}
GRADE_APPROVER_ROLES = {"SUPER_ADMIN", "COORDINATOR", "DEPARTMENT_HEAD", "REGISTRAR"}

# Roles that keep institution-wide visibility. Every other role is limited to
# the department it belongs to (see `scope_by_department`).
CROSS_DEPARTMENT_ROLES = ADMIN_ROLES | REGISTRAR_ROLES | FINANCE_ROLES
# Roles whose records are confined to their own department.
DEPARTMENT_SCOPED_ROLES = {"DEPARTMENT_HEAD", "INSTRUCTOR", "STUDENT"}


def user_has_role(user, allowed_roles: set[str]) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    return getattr(user, "role", None) in allowed_roles


def department_for_user(user):
    """Return the Department a user belongs to, or None when unassigned.

    Students are resolved through their student profile's program, instructors
    through their instructor profile, and every other role through the explicit
    ``User.department`` link. The profile is authoritative for students and
    instructors so a user cannot widen their own scope by editing the user row.
    """
    if not user or not user.is_authenticated:
        return None
    role = getattr(user, "role", None)
    if role == "INSTRUCTOR":
        profile = getattr(user, "instructor_profile", None)
        if profile is not None and profile.department_id:
            return profile.department
        return None
    if role == "STUDENT":
        profile = getattr(user, "student_profile", None)
        if profile is not None and profile.program_id and profile.program.department_id:
            return profile.program.department
        return None
    # Department heads (and any other staff with an explicit link).
    return getattr(user, "department", None)


def is_department_scoped(user) -> bool:
    """Whether the user's visibility must be limited to their own department."""
    if not user or not user.is_authenticated or user.is_superuser:
        return False
    return getattr(user, "role", None) in DEPARTMENT_SCOPED_ROLES


def scope_by_department(user, queryset, department_lookup: str = "department"):
    """Limit a queryset to the user's department for department-scoped roles.

    Cross-department roles (admins, coordinator, registrar, finance) get the
    queryset untouched. Scoped roles with no resolvable department get nothing.
    """
    if not is_department_scoped(user):
        return queryset
    department = department_for_user(user)
    if department is None:
        return queryset.none()
    # Foreign-key lookups accept a model instance, but a raw pk lookup needs
    # the primary key value itself.
    if department_lookup == "pk":
        return queryset.filter(pk=department.pk)
    return queryset.filter(**{department_lookup: department})


class RoleWritePermission(BasePermission):
    """Base permission allowing authenticated reads and restricting writes to specified roles."""

    allowed_write_roles: set[str] = ADMIN_ROLES
    allow_anonymous_read: bool = False

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return self.allow_anonymous_read or bool(request.user and request.user.is_authenticated)
        return user_has_role(request.user, self.allowed_write_roles)


class IsAcademicStaffOrReadOnly(RoleWritePermission):
    allowed_write_roles = ACADEMIC_STAFF_ROLES


class IsRegistrarOrAdminOrReadOnly(RoleWritePermission):
    allowed_write_roles = REGISTRAR_ROLES


class IsFinanceOrAdminOrReadOnly(RoleWritePermission):
    allowed_write_roles = FINANCE_ROLES
    allow_anonymous_read = False


class IsAdminOrCoordinatorOrReadOnly(RoleWritePermission):
    allowed_write_roles = ADMIN_ROLES | {"DEPARTMENT_HEAD", "REGISTRAR"}


class IsAdminRole(BasePermission):
    """Allows only administrative roles (used to gate user-management writes)."""

    def has_permission(self, request, view):
        return user_has_role(request.user, ADMIN_ROLES)


class IsGradeApprover(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, GRADE_APPROVER_ROLES)


class IsFinanceOfficerOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, FINANCE_ROLES)
