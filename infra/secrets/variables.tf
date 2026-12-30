variable "environment" {
  description = "Environment name, e.g. dev. Part of the secret's name."
  type        = string
}

variable "recovery_window_days" {
  description = "How many days a deleted secret can still be brought back."
  type        = number
}
