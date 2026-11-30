# NHIH RBAC workspace model

## Confirmed requirements
- Staff have unique individual accounts linked to staff profiles.
- Members of the same functional group share a workspace layout, tools and baseline permissions; personal assignments and records are scoped to the authenticated member ID.
- Operations Manager is also Super Admin, using one account with both roles.
- Job title, functional group and security roles are distinct attributes. Never derive elevated permissions from a job title or a client-supplied group.

## Proposed implementation (subject to validation)
- Functional groups are configurable records with explicit membership; initial examples include Data Engineering, Data Analysis, ICT, M&E, Digital Health and Administration. Confirm actual roster before seeding.
- Group resources require explicit group membership; personal resources require ownership or authorized management access. Deny by default on the server. Shared workspace layout does not imply unrestricted access to colleagues' records.
- The existing public display remains separate; no private staff details exposed by new APIs.
- Privileged account grants require explicit authorized provisioning, audited changes and session revocation when access changes.
- Test two distinct accounts in the same group for identical baseline permissions and cross-account isolation; test group boundaries, deactivation and combined operations_manager/super_admin roles.

No production migration or account provisioning is authorized by this design document alone.

## Confirmed official workforce roles (supersedes earlier example groups)
Operations Manager; Program Lead; Data Engineer; Data Analyst; Public Health Officer; M&E Officer; Operations Officer; Data Scientist.
Operations Manager holds both operations_manager and super_admin security roles. Other job titles do not automatically confer privileged access. Operations Officer delegated operational permissions and Program Lead scope require explicit permission configuration and tests. All active staff can use private messaging. Functional groups and job titles must remain extensible without code changes; workspace capabilities are proposed, not implemented. Preview should cover all eight job titles plus a second Data Engineer to test same-group isolation (nine fictional accounts). Do not seed actual staff or modify production.
