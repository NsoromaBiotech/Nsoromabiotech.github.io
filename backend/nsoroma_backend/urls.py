from django.contrib import admin
from django.urls import path
from mailing import views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", views.health),
    path("api/enquiries/", views.enquiry),
    path("api/interests/", views.register_interest),
    path("api/interests/confirm/", views.confirm_interest),
    path("api/interests/unsubscribe/", views.unsubscribe),
]
admin.site.site_header = "Nsoroma Biotech"
admin.site.site_title = "Nsoroma enquiries"
admin.site.index_title = "Requests, registrations and mail delivery"
