locals {
  # Bucket names are global; the account ID keeps this one unique (devops.md, Naming &
  # Tagging).
  state_bucket_name = "menu-labs-${var.environment}-terraform-state-${var.aws_account_id}"
}

resource "aws_s3_bucket" "terraform_state" {
  bucket = local.state_bucket_name

  # Losing the bucket loses this environment's record of what it owns.
  lifecycle {
    prevent_destroy = true
  }
}

# Versions let a broken or wrongly overwritten state be rolled back.
resource "aws_s3_bucket_versioning" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Service-managed keys: free, where a customer-managed key costs every month and adds
# nothing while only the project's own team members can read the bucket.
resource "aws_s3_bucket_server_side_encryption_configuration" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Access is decided by policy alone, never by per-object ACLs.
resource "aws_s3_bucket_ownership_controls" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# The state can hold sensitive values, so it never travels unencrypted.
data "aws_iam_policy_document" "terraform_state_tls_only" {
  statement {
    sid     = "DenyRequestsWithoutTls"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      aws_s3_bucket.terraform_state.arn,
      "${aws_s3_bucket.terraform_state.arn}/*",
    ]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id
  policy = data.aws_iam_policy_document.terraform_state_tls_only.json

  # Changing the policy while the public access block is still being set can be refused.
  depends_on = [aws_s3_bucket_public_access_block.terraform_state]
}

# Every write keeps the previous version, so without expiry the bucket only grows.
resource "aws_s3_bucket_lifecycle_configuration" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id

  rule {
    id     = "expire-old-state-versions-and-unfinished-uploads"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = var.state_noncurrent_version_retention_days
    }

    # Every run creates and deletes a lock file, and each delete leaves a marker that
    # outlives the old version it hides.
    expiration {
      expired_object_delete_marker = true
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = var.state_incomplete_upload_retention_days
    }
  }

  # Expiring old versions has no meaning until versioning is on.
  depends_on = [aws_s3_bucket_versioning.terraform_state]
}

# Terraform works as this role, not with the developer's own sign-in keys: some services
# refuse those when they need an encryption key on the caller's behalf (ML-0037). Created
# here because it has to exist before the environment's first run.
data "aws_iam_policy_document" "terraform_role_trust" {
  statement {
    sid     = "AllowFullAccessTeamMembers"
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${var.aws_account_id}:role/${var.terraform_role_trusted_role}"]
    }
  }
}

resource "aws_iam_role" "terraform" {
  name               = "menu-labs-${var.environment}-terraform"
  description        = "Terraform works as this role in the ${var.environment} environment."
  assume_role_policy = data.aws_iam_policy_document.terraform_role_trust.json
}

# Full rights, because Terraform creates every kind of resource, roles included. No more
# than the people the role trusts already have.
resource "aws_iam_role_policy_attachment" "terraform_administrator" {
  role       = aws_iam_role.terraform.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}
