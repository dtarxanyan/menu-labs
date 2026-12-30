# Created empty: the developer puts the value in by hand, so it is never in git or in the
# state (ADR-0025). Never add the value here.
resource "aws_secretsmanager_secret" "backend" {
  name                    = "menu-labs/${var.environment}/backend"
  description             = "What the API needs and must stay secret. Its values are put in by hand."
  recovery_window_in_days = var.recovery_window_days
}
