CREATE TABLE `audit_logs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`organization_id` varchar(36),
	`actor_user_id` varchar(36),
	`action` varchar(64) NOT NULL,
	`target_type` varchar(32),
	`target_id` varchar(191),
	`metadata` json,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_webhook_events` (
	`id` varchar(191) NOT NULL,
	`provider` varchar(32) NOT NULL,
	`type` varchar(64) NOT NULL,
	`received_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_webhook_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` varchar(32) NOT NULL,
	`monthly_price_cents` int unsigned NOT NULL,
	`currency` varchar(3) NOT NULL,
	`limits` json NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`position` int NOT NULL DEFAULT 0,
	CONSTRAINT `plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`plan_id` varchar(32) NOT NULL,
	`status` varchar(16) NOT NULL,
	`current_period_end` timestamp(3) NOT NULL,
	`provider` varchar(32) NOT NULL DEFAULT 'manual',
	`provider_ref` varchar(191),
	`requested_plan_id` varchar(32),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `subscriptions_organization_uq` UNIQUE(`organization_id`)
);
--> statement-breakpoint
CREATE TABLE `usage_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`kind` varchar(32) NOT NULL,
	`quantity` int unsigned NOT NULL DEFAULT 1,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `usage_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_plan_id_plans_id_fk` FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_requested_plan_id_plans_id_fk` FOREIGN KEY (`requested_plan_id`) REFERENCES `plans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `usage_events` ADD CONSTRAINT `usage_events_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_logs_organization_created_idx` ON `audit_logs` (`organization_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_action_idx` ON `audit_logs` (`action`);--> statement-breakpoint
CREATE INDEX `subscriptions_provider_ref_idx` ON `subscriptions` (`provider_ref`);--> statement-breakpoint
CREATE INDEX `usage_events_org_kind_created_idx` ON `usage_events` (`organization_id`,`kind`,`created_at`);--> statement-breakpoint
INSERT IGNORE INTO `plans` (`id`, `monthly_price_cents`, `currency`, `limits`, `is_active`, `position`) VALUES
  ('free', 0, 'MAD', '{"restaurants":1,"dishes":30,"arModels":3,"aiImports":1}', true, 0),
  ('pro', 29900, 'MAD', '{"restaurants":1,"dishes":null,"arModels":50,"aiImports":10}', true, 1),
  ('business', 89900, 'MAD', '{"restaurants":10,"dishes":null,"arModels":null,"aiImports":null}', true, 2);
