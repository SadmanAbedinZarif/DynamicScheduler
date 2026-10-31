# Privacy Policy for DynamicScheduler

**Last updated:** October 31, 2026

DynamicScheduler ("we", "our", or "us") respects your privacy and is committed to protecting the personal data of our users ("you"). This Privacy Policy explains how our application accesses, collects, uses, and safeguards your information when you use our mobile and web application.

---

## 1. Information We Collect

### A. Google User Profile Information
When you authenticate using Google Sign-In, we request read access to basic OpenID identity data:
- Your name and email address (to identify your user account).
- Your profile picture (to personalize your in-app profile header).

### B. Google Calendar Data (Read-Only)
With your explicit consent, DynamicScheduler accesses `https://www.googleapis.com/auth/calendar.readonly`:
- **Event Titles and Scheduled Times**: Used strictly to compute recommended advance departure times so you can arrive on time.
- **Event Locations**: Used to calculate travel distances, transit duration, live traffic bottlenecks, and weather forecasts.
- **No Modification or Creation**: We never create, modify, share, or delete any of your calendar events.

### C. Device Geolocation
With device permission, DynamicScheduler queries your real-time GPS coordinates (`expo-location`):
- Coordinates are used solely as the trip origin to calculate travel time, live traffic delays, and local precipitation forecasts along your route.

---

## 2. How We Use Your Information

- To calculate context-aware commute lead times using AI reasoning, traffic telemetry, and weather forecasts.
- To schedule local device alarm notifications ensuring punctual arrivals.
- To store your departure alert history securely in Supabase under Row-Level Security (RLS) linked only to your user ID.

---

## 3. Data Sharing & Third-Party Disclosure

- **We do NOT sell, rent, or trade your personal data or Google Calendar data.**
- We do not use your Google Calendar data for advertising, profiling, or data broker services.
- Data is transmitted only over encrypted HTTPS/TLS connections to official Google, Open-Meteo, and Supabase endpoints.

---

## 4. Data Retention and Deletion

- You can delete your account and all associated departure history at any time by signing out or requesting account deletion.
- You can revoke DynamicScheduler's access to your Google Account at any time via [Google Security Settings](https://myaccount.google.com/permissions).

---

## 5. Contact Us

If you have any questions or concerns about this Privacy Policy, please contact:
- **Email**: ads.saiko@gmail.com
- **Repository**: [https://github.com/SadmanAbedinZarif/DynamicScheduler](https://github.com/SadmanAbedinZarif/DynamicScheduler)
