from django.contrib import admin

from .models import Announcement, DiscussionReply, DiscussionThread


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ("title", "audience", "pinned", "published_at")
    list_filter = ("pinned", "audience")


@admin.register(DiscussionThread)
class DiscussionThreadAdmin(admin.ModelAdmin):
    list_display = ("title", "course", "author", "is_pinned", "created_at")


@admin.register(DiscussionReply)
class DiscussionReplyAdmin(admin.ModelAdmin):
    list_display = ("thread", "author", "created_at")
