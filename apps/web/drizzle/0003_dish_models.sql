CREATE TABLE `dish_models` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`dish_id` varchar(36),
	`file_key` varchar(512) NOT NULL,
	`file_name` varchar(191) NOT NULL,
	`size_bytes` int unsigned NOT NULL,
	`real_width_cm` int unsigned,
	`source` varchar(16) NOT NULL DEFAULT 'upload',
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `dish_models_id` PRIMARY KEY(`id`),
	CONSTRAINT `dish_models_dish_uq` UNIQUE(`dish_id`)
);
--> statement-breakpoint
ALTER TABLE `dish_models` ADD CONSTRAINT `dish_models_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dish_models` ADD CONSTRAINT `dish_models_dish_id_dishes_id_fk` FOREIGN KEY (`dish_id`) REFERENCES `dishes`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dish_models` ADD CONSTRAINT `dish_models_restaurant_fk` FOREIGN KEY (`restaurant_id`,`organization_id`) REFERENCES `restaurants`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `dish_models_organization_id_idx` ON `dish_models` (`organization_id`);--> statement-breakpoint
CREATE INDEX `dish_models_restaurant_idx` ON `dish_models` (`restaurant_id`,`organization_id`);