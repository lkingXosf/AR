CREATE TABLE `model_generation_jobs` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`dish_id` varchar(36) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'queued',
	`attempt` int unsigned NOT NULL DEFAULT 1,
	`seed` int unsigned NOT NULL,
	`progress` int unsigned NOT NULL DEFAULT 0,
	`eta_seconds` int unsigned,
	`photo_keys` json NOT NULL,
	`real_width_cm` int unsigned,
	`result_key` varchar(512),
	`result_size_bytes` int unsigned,
	`error` varchar(64),
	`model_id` varchar(36),
	`created_by` varchar(36) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `model_generation_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `model_generation_jobs` ADD CONSTRAINT `model_generation_jobs_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_generation_jobs` ADD CONSTRAINT `model_generation_jobs_dish_id_dishes_id_fk` FOREIGN KEY (`dish_id`) REFERENCES `dishes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_generation_jobs` ADD CONSTRAINT `model_generation_jobs_model_id_dish_models_id_fk` FOREIGN KEY (`model_id`) REFERENCES `dish_models`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_generation_jobs` ADD CONSTRAINT `model_generation_jobs_restaurant_fk` FOREIGN KEY (`restaurant_id`,`organization_id`) REFERENCES `restaurants`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `model_generation_jobs_organization_id_idx` ON `model_generation_jobs` (`organization_id`);--> statement-breakpoint
CREATE INDEX `model_generation_jobs_restaurant_idx` ON `model_generation_jobs` (`restaurant_id`,`organization_id`);