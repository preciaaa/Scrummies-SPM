-- Migration: Add status and invited_at columns to project_collaborator table
-- This migration is optional and can be run when you want to support pending invitations

-- Add status column with default value 'active'
ALTER TABLE project_collaborator 
ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';

-- Add invited_at column to track when the invitation was sent
ALTER TABLE project_collaborator 
ADD COLUMN IF NOT EXISTS invited_at TIMESTAMP;

-- Add index for faster queries on status
CREATE INDEX IF NOT EXISTS idx_project_collaborator_status 
ON project_collaborator(status);

-- Add index for faster queries on project_id and status together
CREATE INDEX IF NOT EXISTS idx_project_collaborator_project_status 
ON project_collaborator(project_id, status);

-- Optional: Add check constraint to ensure status is valid
ALTER TABLE project_collaborator 
ADD CONSTRAINT IF NOT EXISTS chk_collaborator_status 
CHECK (status IN ('active', 'pending', 'declined', 'removed'));

-- Update existing records to have 'active' status
UPDATE project_collaborator 
SET status = 'active' 
WHERE status IS NULL;

-- Optional: Set invited_at for existing records (use created_at if available)
-- UPDATE project_collaborator 
-- SET invited_at = created_at 
-- WHERE invited_at IS NULL AND created_at IS NOT NULL;

COMMENT ON COLUMN project_collaborator.status IS 
'Status of the collaboration: active, pending, declined, or removed';

COMMENT ON COLUMN project_collaborator.invited_at IS 
'Timestamp when the user was invited to collaborate on the project';
