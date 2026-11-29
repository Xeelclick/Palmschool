# School Manager — Staff & Classroom Management Plan

Covers the director experience: inviting staff, assigning duty posts, assigning
subject teachers to classes, teacher dashboards (multi-class roll call +
attendance), and CA/Exam recording.

---

## 1. School approval (payment confirmed) → director full access

- When the admin approves a school's **subscription payment**, the director's
  user doc flips to `status: 'APPROVED'`.
- The director now has full access to the School Director dashboard.

---

## 2. Staff invitation link

- Each school gets a **unique invite token**:
  ```
  schools/{schoolId}.inviteToken = 'SCH-9F2KQ'
  ```
- Director shares: `https://schoolmanager.app/join?school=SCH-9F2KQ`
- A staff/teacher who registers through this link is **automatically attached** to
  that school:
  ```
  users/{staffUid} = { schoolId, status: 'PENDING', referredInvite: 'SCH-9F2KQ', ... }
  ```
- The **director approves the staff member** and assigns their role/duties from the
  director panel. Until then the staff member cannot access the dashboard.

---

## 3. Duty post & role allocation (director panel)

The director manages all staff posts. Each staff member gets:

```
users/{staffUid}
  role                 // TEACHER (or OFFICE_STAFF)
  allocatedPositions   // ['FORM_MASTER', 'SUBJECT_TEACHER', ...]
  assignedFormClassId  // if they are Form Master
  assignedFormClassName
  assignedSubjects      // [ { subject, classId }, ... ]
```

A teacher can be assigned to **multiple classes** and **multiple subjects**.

---

## 4. Class / subject-teacher assignment

```
classes/{classId}
  schoolId
  name              // 'JSS 1A'
  formTeacherId
  subjects          // ['Mathematics', 'English', ...]

classAssignments/{assignmentId}
  classId
  teacherId
  subject
```

- The director creates classes and assigns subject teachers.
- A teacher appears in every class they're assigned to.

---

## 5. Teacher dashboard (multi-class)

A teacher sees **all students from all assigned classes** in one dashboard:
- Run **daily roll call / attendance** (per class, per date)
- **Record CA tests and Exams** (CA1, CA2, Exam → 20/20/60)

---

## 6. Attendance

```
attendance/{attendanceId}
  schoolId
  classId
  date
  studentId
  status        // PRESENT | ABSENT | LATE
  markedBy      // teacher UID
```

---

## 7. Scores (CA + Exam)

```
scores/{scoreId}
  schoolId
  studentId
  subject
  ca1
  ca2
  exam
  total      // computed = ca1 + ca2 + exam
  term
  session
```

A teacher can only enter scores/attendance for the classes they are assigned to.

---

## 8. Security-notes (to refine in firestore.rules)

Current rules allow any school member (teacher) to write students/scores/attendance
for the whole school. For the classroom model we should tighten to:
- Teacher may read students of their **assigned classes only**.
- Teacher may write `scores` / `attendance` only for their assigned classes.
- Director & admin may manage everything within the school.

(This refinement will be coded once the frontend is in place.)
