CREATE TABLE `menu_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`type` varchar(16) NOT NULL,
	`dish_id` varchar(36),
	`qr_code_id` varchar(36),
	`locale` varchar(5),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `menu_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `menu_events` ADD CONSTRAINT `menu_events_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `menu_events` ADD CONSTRAINT `menu_events_restaurant_fk` FOREIGN KEY (`restaurant_id`,`organization_id`) REFERENCES `restaurants`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `menu_events_organization_id_idx` ON `menu_events` (`organization_id`);--> statement-breakpoint
CREATE INDEX `menu_events_restaurant_created_idx` ON `menu_events` (`restaurant_id`,`organization_id`,`created_at`);