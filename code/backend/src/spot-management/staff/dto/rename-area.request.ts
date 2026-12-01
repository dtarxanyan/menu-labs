import { AreaNameField } from './area-name.field';

/** `PUT /api/staff/areas/:id/name` — the new name (SPEC-0003, FR2). */
export class RenameAreaRequest extends AreaNameField {}
