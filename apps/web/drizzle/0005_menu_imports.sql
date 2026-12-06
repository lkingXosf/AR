CREATE TABLE `menu_imports` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`source` varchar(16) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`progress` int unsigned NOT NULL DEFAULT 0,
	`source_url` varchar(2048),
	`file_keys` json NOT NULL,
	`translate` boolean NOT NULL DEFAULT false,
	`result` json,
	`error` varchar(64),
	`target_menu_id` varchar(36),
	`created_by` varchar(36) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	`completed_at` timestamp(3),
	CONSTRAINT `menu_imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `menu_imports` ADD CONSTRAINT `menu_imports_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `menu_imports` ADD CONSTRAINT `menu_imports_restaurant_fk` FOREIGN KEY (`restaurant_id`,`organization_id`) REFERENCES `restaurants`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `menu_imports_organization_id_idx` ON `menu_imports` (`organization_id`);--> statement-breakpoint
CREATE INDEX `menu_imports_restaurant_idx` ON `menu_imports` (`restaurant_id`,`organization_id`);