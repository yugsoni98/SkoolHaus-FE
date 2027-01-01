# Old backend calls and their new /api/v1 endpoints

F0 moved sign-in, two-step codes, choosing an organisation, password reset, password change,
logout and token refresh onto `src/lib/api/`. F1 moved every screen below onto the new
endpoints, keeping its look as it is, and added Staff, Parents and Admissions screens in the
same look. Rows marked F1 are done.

| Old call | Used in | New endpoint | What changes |
|---|---|---|---|
| `/auth/login` | LoginForm | `POST /auth/login/password` (then `/auth/login/mfa` or `/auth/select-org` when asked) | Done in F0. Takes `identifier` (email or phone) in place of `username`. |
| `/auth/logout` | App | `POST /auth/logout` | Done in F0. Ends the refresh cookie too. |
| `/auth/change_password` | PasswordReset | `POST /me/password` | Done in F0. `current_password`, `new_password`. |
| (none: the forgot-password form was simulated) | ForgotPasswordModal | `POST /auth/password/reset/request`, then `/auth/password/reset/confirm` | Done in F0. A code is sent, then a new password is set with it. |
| `/academic_year/get_acadmic_year` | AcademicYearManagement, Header, ModernHeader | `GET /academic/years?school_id=` | Done in F1. A list of years with `status` (`draft`, `active`, `closed`) and terms. |
| `/academic_year/add_academic_year` | AcademicYearManagement, AcademicYearSetupWizard | `POST /academic/years` | Done in F1. `school_id`, `name`, `start_date`, `end_date`, `board`. |
| `/academic_year/set_current_academic_year` | ModernHeader | `POST /academic/years/{id}/activate` | Done in F1. Only one active year per school. |
| `/course/get_course`, `/course/course_dd` | ClassManagement, SectionManagement, SubjectManagement | `GET /academic/classes?year_id=` or `GET /academic/structure?year_id=` | Done in F1. A course is a class; the structure call returns classes with their sections. |
| `/course/create` | ClassManagement | `POST /academic/classes` (or `/academic/classes/preset` for a range) | Done in F1. |
| `/course/get_section`, `/course/section_dd` | SectionManagement, SubjectManagement | `GET /academic/sections?year_id=&class_id=` | Done in F1. |
| `/course/add_section` | SectionManagement | `POST /academic/sections` | Done in F1. |
| `/subject/add_subjects` | SubjectManagement | `POST /academic/subjects`, `PUT /academic/classes/{id}/plan` | Done in F1. Subjects belong to the school; the class plan says which a class takes. |
| `/institute/get_institutes` | InstituteCards | `GET /platform/schools` | Done in F1. Paged with `cursor`. |
| `/institute/add_institute` | InstituteCards | `POST /platform/schools` | Done in F1. |
| `/institute/get_modules`, `/institute/get_institute_modules` | InstituteCards | `GET /system/modules`, `GET /me/modules` | Done in F1. Modules are part of the code now. |
| `/institute/add_module`, `/institute/add_sub_module`, `/institute/get_sub_modules` | (api file only) | none | Modules can't be made from the screen any more, so these go. Switching one on or off for a school is `PUT /platform/schools/{id}/modules/{key}`. |
| `/institute/get_roles`, `/institute/add_role` | RoleManagement | `GET /access/roles`, `POST /access/roles` | Done in F1. |
| `/institute/get_role_permissions` | RoleManagement | `GET /access/permissions` plus the role's own `permissions` | Done in F1. Permissions are codes such as `fees.invoice.read`. |
| (none: the list was sample data) | StudentManagement | `GET /people/students?school_id=`, `GET /people/students/{id}/guardians` | Done in F1. Parents are read for the students on the page shown. Students can't be deleted; leaving is recorded with a transfer certificate. |
| (none: the form only showed a message) | StudentForm | `POST /people/students` with `enrolment`, then `POST /people/students/{id}/guardians` | Done in F1. Religion, previous school, medical notes and other notes aren't saved yet. "Other" gender is sent as transgender, the UDISE+ term. |
| (none: the upload was simulated) | StudentManagement bulk upload | `POST /people/import?year_id=&check_only=true`, then `check_only=false` | Done in F1. CSV only. Every row is saved or none. |
| (new) | StaffManagement (sidebar "HR") | `POST /identity/accounts` (sends a sign-in invite), then `POST /people/staff`; `GET /people/staff`, `PATCH /people/staff/{id}` | Added in F1. |
| (new) | GuardianManagement (sidebar "Parents") | `GET /people/guardians?phone=`, the guardians of each student in a section, `POST /people/guardians/{id}/invite` | Added in F1. |
| (new) | AdmissionsManagement (sidebar "Admissions") | `/admissions/cycles`, `/cycles/{id}/seats`, `/enquiries`, `/applications`, `/applications/{id}/status`, `/applications/{id}/enrol` | Added in F1. |
| (none: the FEE item was a placeholder) | FeeManagement (sidebar "FEE") | `/fees/heads`, `/fees/structures` (+ `/approve`), `/fees/invoices/generate`, `/fees/students/{id}/account`, `/fees/payments` (+ `/clear`, `/bounce`, `/receipt.pdf`), `/fees/concessions`, `/fees/student-concessions` (+ `/decide`), `/fees/reports/defaulters` | Added in F2. Amounts are paise. Collect, Dues, Concessions and Fee Setup tabs. |
| (none: the Reports item was a placeholder) | FeeReports (sidebar "Reports") | `/fees/reports/day-book`, `/fees/reports/collection`, `/fees/reports/defaulters` | Added in F2. The backend sends CSV; the screen shows it as a table and downloads it. |
| (sample figures) | UnifiedDashboard fee card and chart, StudentManagement fee figures | `/fees/reports/collection`, `/fees/invoices` | F2. Real figures when the fees module is on; the sample figures stay otherwise. |
| (none: the Attendance item was a placeholder) | AttendanceManagement (sidebar "Attendance") | `/attendance/sections/{id}/sheet` (GET, PUT with `version`), `/attendance/leave` (+ `/decide`), `/attendance/reports/shortage`, `/attendance/staff/day`, `/attendance/staff/leave` (+ `/decide`) | Added in F3. Register, Leave Requests, Below 75% and Staff tabs. A register changed by someone else is reloaded, not overwritten. |
| (sample figures) | UnifiedDashboard attendance card, today's chart and weekly chart; StudentManagement attendance figure | `/attendance/reports/daily` (new in backend B10), `/attendance/students/{id}/summary` | F3. Real figures when the attendance module is on. |
| (none: new) | MessagesManagement (sidebar "Messages") | `/comms/notices` (+ `/publish`, `/receipts`), `/comms/templates` (GET, PUT, `/preview`), `/comms/messages`, `/comms/usage` | Added in F4. Notices to the whole school, chosen classes or sections, or staff, with read and acknowledged counts; alert templates; the delivery log. No SMS or WhatsApp account is connected, so those messages show as not sent. |
| (sample notifications) | ModernHeader bell, NoticeInbox (sidebar "Notices") | `/me/notices`, `/me/notices/{id}/read`, `/me/notices/{id}/acknowledge` | F4. Everyone's own notices. Parents and students sign in without a school header and see only the dashboard and Notices until F7. |
| (none: the Timetable item was a placeholder) | TimetableManagement (sidebar "Timetable") | `/timetable/bell-schedules`, `/timetable/timetables` (list is new in backend B11), `/timetable/timetables/{id}` (grid by section or teacher), `/slots` (PUT, DELETE), `/generate`, `/publish`, `/academic/classes/{id}/plan` (periods a week), `/academic/teaching-assignments`, `/timetable/substitutions` (+ `/suggest`) | Added in F5. Timetable, Teaching Load, Substitutions and Bell Schedule tabs. A period set by hand is locked so generating again keeps it. |
| (sample periods) | UnifiedDashboard "Today's Timetable" | `/me/timetable` | F5. A teacher's own periods today, with substitutions they cover. |
| (none: the Exams item was a placeholder) | ExamManagement (sidebar "Exams & Results") | `/exams/plans` (+ `/{id}`, `/sheets`, `/compute`, `/results`, `/publish`, `/export`, `/students/{id}/remark`, `/students/{id}/report-card.pdf`), `/exams/sheets` (+ `/marks`, `/submit`, `/approve`, `/reopen`), `/exams/hpc`, `/exams/students/{id}/hpc` | Added in F6. Marks Entry, Results, Progress Card and Exam Plan tabs. Marks someone entered are approved by someone else. |
| (sample chart) | UnifiedDashboard subject performance chart | `/exams/plans`, `/exams/plans/{id}/results` | F6. Average percent per subject from the latest plan with results. |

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

1. Start SkoolHaus-BE on port 8000.
2. Add `http://localhost:3000` to the backend's `CORS_ORIGINS`. The dev server runs on port 3000,
   and the backend checks the page's origin on refresh and logout.
3. Copy `.env.example` to `.env`, then `npm install` and `npm run dev`.

## F7: parent, student and teacher screens

| Screen | Calls |
|---|---|
| Family home (parents and students, child switcher) | GET /me/home, /me/fees, /me/attendance, /me/timetable, /me/results (no school header) |
| Fees tab | GET /me/fees; POST /me/fees/orders (online payment, answers fees.online_off until a gateway is set up); GET /me/fees/payments/{id}/receipt.pdf (B12) |
| Attendance tab | GET /me/attendance; POST /me/attendance/leave; DELETE /me/attendance/leave/{id} |
| Timetable tab | GET /me/timetable (children[]) |
| Results tab | GET /me/results; GET /me/results/{plan}/students/{student}/report-card.pdf |
| My Day (anyone who teaches) | GET /me/home (teaching), /me/timetable (teaching); POST and GET /me/attendance/staff-leave (GET is B12) |
| Staff who are parents | "My Children" opens the family home |

## F8: SkoolHaus rebrand, school-first branding

| Spot | Calls |
|---|---|
| Header, sidebar, page title, loaders (school name and logo) | GET /me/schools, GET /me/schools/{id}/logo (B13) |
| Institute dialog, School Logo | PUT /platform/schools/{id}/logo (raw PNG or JPEG body), DELETE /platform/schools/{id}/logo |
| Sign-in page | No call: the school last used on this device, kept in localStorage skoolhaus.brand |
| Every call | X-SkoolHaus-Client: web (the backend still reads X-ClassHive-Client) |
