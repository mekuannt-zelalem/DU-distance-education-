"""Seed learning units + readable study-guide materials for every active course.

Idempotent: skips courses that already have units. Safe to re-run.
"""
import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.core.files.base import ContentFile

from apps.courses.models import Course
from apps.learning.models import CourseUnit, LearningMaterial

UNIT_TITLES = [
    ("Course overview and foundations", "Start here: what this course covers, key terms, and how to succeed in the module."),
    ("Core concepts", "The central ideas of the course, explained step by step with worked examples."),
    ("Applied practice", "Hands-on exercises and case studies that apply what you learned to real scenarios."),
    ("Review and assessment prep", "Summary of the module, common exam questions, and preparation tips."),
]


def guide_markdown(course: Course, unit_title: str, description: str) -> str:
    return f"""# {course.code} — {unit_title}

{description}

## Study guide

This unit of **{course.title}** ({course.code}) is part of the {course.department.name if course.department else 'programme'} curriculum at Dilla University.

### What you will learn
- The key concepts introduced in this unit.
- How to apply them in assignments and examinations.
- Where this unit connects to the rest of the course.

### How to use this material
1. Read the unit description in the Learning Center.
2. Work through the examples slowly and take notes.
3. Complete the practice exercises before moving to the next unit.
4. Use the AI study assistant to summarize or quiz yourself.

### Assessment tips
- Revise this guide before the unit quiz or assignment deadline.
- Focus on definitions, formulas, and worked examples.

---
*Generated study guide for {course.code} · {unit_title}*
"""


def main():
    created_units = 0
    created_materials = 0
    for course in Course.objects.filter(is_active=True).select_related("department"):
        if course.units.exists():
            continue
        for idx, (title, desc) in enumerate(UNIT_TITLES, start=1):
            unit = CourseUnit.objects.create(
                course=course,
                title=title,
                description=desc,
                order=idx,
                duration_minutes=45,
                is_published=True,
            )
            created_units += 1
            content = guide_markdown(course, title, desc).encode("utf-8")
            filename = f"{course.code.lower()}-unit-{idx}-study-guide.md"
            LearningMaterial.objects.create(
                unit=unit,
                title=f"{title} — study guide",
                material_type=LearningMaterial.MaterialType.DOCUMENT,
                file=ContentFile(content, name=filename),
                order=1,
            )
            created_materials += 1
        print(f"  {course.code} {course.title}: 4 units + guides")

    print(f"Done: {created_units} units, {created_materials} materials created.")


if __name__ == "__main__":
    main()
