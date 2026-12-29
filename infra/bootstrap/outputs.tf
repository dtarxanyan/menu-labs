output "state_bucket_name" {
  description = "The environment's state bucket, as its backend.tf names it."
  value       = aws_s3_bucket.terraform_state.bucket
}

output "terraform_role_arn" {
  description = "The role terraform.sh switches to before every run."
  value       = aws_iam_role.terraform.arn
}
