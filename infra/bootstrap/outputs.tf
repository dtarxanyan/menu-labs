output "state_bucket_name" {
  description = "The environment's state bucket, as its backend.tf names it."
  value       = aws_s3_bucket.terraform_state.bucket
}
