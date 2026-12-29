# Old backend calls and their new /api/v1 endpoints

F0 moved sign-in, two-step codes, choosing an organisation, password reset, password change,
logout and token refresh onto `src/lib/api/`. Every screen below still calls the old path and
moves over in F1, one screen at a time, keeping its look as it is.

| Old call | Used in | New endpoint | What changes |
|---|---|---|---|
| `/auth/login` | LoginForm | `POST /auth/login/password` (then `/auth/login/mfa` or `/auth/select-org` when asked) | Done in F0. Takes `identifier` (email or phone) in place of `username`. |
| `/auth/logout` | App | `POST /auth/logout` | Done in F0. Ends the refresh cookie too. |
| `/auth/change_password` | PasswordReset | `POST /me/password` | Done in F0. `current_password`, `new_password`. |
| (none: the forgot-password form was simulated) | ForgotPasswordModal | `POST /auth/password/reset/request`, then `/auth/password/reset/confirm` | Done in F0. A code is sent, then a new password is set with it. |
| `/academic_year/get_acadmic_year` | AcademicYearManagement, Header, ModernHeader | `GET /academic/years?school_id=` | F1. A list of years with `status` (`draft`, `active`, `closed`) and terms. |
| `/academic_year/add_academic_year` | AcademicYearManagement, AcademicYearSetupWizard | `POST /academic/years` | F1. `school_id`, `name`, `start_date`, `end_date`, `board`. |
| `/academic_year/set_current_academic_year` | ModernHeader | `POST /academic/years/{id}/activate` | F1. Only one active year per school. |
| `/course/get_course`, `/course/course_dd` | ClassManagement, SectionManagement, SubjectManagement | `GET /academic/classes?year_id=` or `GET /academic/structure?year_id=` | F1. A course is a class; the structure call returns classes with their sections. |
| `/course/create` | ClassManagement | `POST /academic/classes` (or `/academic/classes/preset` for a range) | F1. |
| `/course/get_section`, `/course/section_dd` | SectionManagement, SubjectManagement | `GET /academic/sections?year_id=&class_id=` | F1. |
| `/course/add_section` | SectionManagement | `POST /academic/sections` | F1. |
| `/subject/add_subjects` | SubjectManagement | `POST /academic/subjects`, `PUT /academic/classes/{id}/plan` | F1. Subjects belong to the school; the class plan says which a class takes. |
| `/institute/get_institutes` | InstituteCards | `GET /platform/schools` | F1. Paged with `cursor`. |
| `/institute/add_institute` | InstituteCards | `POST /platform/schools` | F1. |
| `/institute/get_modules`, `/institute/get_institute_modules` | InstituteCards | `GET /system/modules`, `GET /me/modules` | F1. Modules are part of the code now. |
| `/institute/add_module`, `/institute/add_sub_module`, `/institute/get_sub_modules` | (api file only) | none | Modules can't be made from the screen any more, so these go. Switching one on or off for a school is `PUT /platform/schools/{id}/modules/{key}`. |
| `/institute/get_roles`, `/institute/add_role` | RoleManagement | `GET /access/roles`, `POST /access/roles` | F1. |
| `/institute/get_role_permissions` | RoleManagement | `GET /access/permissions` plus the role's own `permissions` | F1. Permissions are codes such as `fees.invoice.read`. |

## How a call is made now

```ts
import { api } from "@/lib/api/client";

const years = await api.get("/academic/years", { school_id });
await api.post("/academic/years", { school_id, name: "2026-27", start_date, end_date });
```

- The access token is kept in memory only. The refresh token is an HttpOnly cookie, and a page
  reload signs back in from it.
- `X-School-Id` comes from the school chosen at sign-in (the first one this person can see, or
  the last one they used). Pass `{ school: false }` to leave it out.
- A 401 refreshes once and repeats the call. If that fails, the person is signed out.
- Errors are thrown as `ApiError` with `status`, `code`, `message` and `details`.
  `errorMessage(err)` gives a line to show.

## The old permission shape

The sidebar and the add, edit and delete buttons read `permissions` as
`[{module_name, sub_modules: [{id, name}]}]`. `legacyPermissions()` in
`src/lib/api/session.ts` builds that from the new codes, so they keep working until each screen
reads the codes itself.

## Running against the new backend

1. Start EduCore on port 8000.
2. Add `http://localhost:3000` to the backend's `CORS_ORIGINS`. The dev server runs on port 3000,
   and the backend checks the page's origin on refresh and logout.
3. Copy `.env.example` to `.env`, then `npm install` and `npm run dev`.
