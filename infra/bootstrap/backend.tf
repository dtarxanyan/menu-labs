# Empty on purpose: one bootstrap serves every environment, so bootstrap.sh passes the
# bucket, key and Region of the environment it runs for.
terraform {
  backend "s3" {}
}
