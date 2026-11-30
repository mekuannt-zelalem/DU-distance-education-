from rest_framework import serializers

from .models import ReportSnapshot


class ReportSnapshotSerializer(serializers.ModelSerializer):
    reportType = serializers.ChoiceField(
        source="report_type", choices=ReportSnapshot.ReportType.choices
    )
    generatedBy = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ReportSnapshot
        fields = ["id", "title", "reportType", "summary", "generatedBy", "createdAt"]

    def get_generatedBy(self, obj: ReportSnapshot) -> str:
        if not obj.generated_by:
            return "System"
        return obj.generated_by.get_full_name() or obj.generated_by.username
