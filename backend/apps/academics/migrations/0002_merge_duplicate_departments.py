from django.db import migrations, models


def merge_duplicate_departments(apps, schema_editor):
    alias = schema_editor.connection.alias
    Department = apps.get_model("academics", "Department")
    departments = list(Department.objects.using(alias).order_by("pk"))
    parent = {department.pk: department.pk for department in departments}

    def find(department_id):
        while parent[department_id] != department_id:
            parent[department_id] = parent[parent[department_id]]
            department_id = parent[department_id]
        return department_id

    seen = {}
    for department in departments:
        for field in ("name", "code"):
            key = (field, getattr(department, field).strip().casefold())
            if key in seen:
                parent[find(department.pk)] = find(seen[key])
            else:
                seen[key] = department.pk

    groups = {}
    for department in departments:
        groups.setdefault(find(department.pk), []).append(department)

    related_models = []
    for model in apps.get_models():
        for field in model._meta.fields:
            if isinstance(field, models.ForeignKey) and field.remote_field.model == Department:
                related_models.append((model, field.attname))

    for group in groups.values():
        canonical = min(group, key=lambda department: department.pk)
        for duplicate in group:
            if duplicate.pk == canonical.pk:
                continue
            for model, field_name in related_models:
                model.objects.using(alias).filter(
                    **{field_name: duplicate.pk}
                ).update(**{field_name: canonical.pk})
            duplicate.delete(using=alias)


class Migration(migrations.Migration):
    dependencies = [
        ("academics", "0001_initial"),
        ("accounts", "0003_user_department"),
        ("communication", "0002_announcement_department"),
        ("courses", "0001_initial"),
        ("instructors", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(merge_duplicate_departments, migrations.RunPython.noop),
    ]
