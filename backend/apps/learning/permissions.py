from apps.core.permissions import ACADEMIC_STAFF_ROLES as STAFF_ROLES
from apps.core.permissions import IsAcademicStaffOrReadOnly, user_has_role


def is_academic_staff(user) -> bool:
    return user_has_role(user, STAFF_ROLES)
