-- Hand-written: schema.prisma cannot express a CHECK constraint.

-- Hostnames are case-insensitive, but the unique index on domains.hostname is not:
-- "MenuLabs.localhost" could be stored beside "menulabs.localhost" for another partner.
-- Storing them only in lower case makes the unique index mean what it should; the lookup
-- lowercases what it is given (ML-0003 review).
ALTER TABLE "domains"
  ADD CONSTRAINT "domains_hostname_lowercase" CHECK ("hostname" = lower("hostname"));
