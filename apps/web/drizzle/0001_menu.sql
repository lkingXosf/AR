CREATE TABLE `categories` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`menu_id` varchar(36) NOT NULL,
	`name` json NOT NULL,
	`description` json,
	`position` int NOT NULL DEFAULT 0,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_id_organization_uq` UNIQUE(`id`,`organization_id`)
);
--> statement-breakpoint
CREATE TABLE `dishes` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`name` json NOT NULL,
	`description` json,
	`price_cents` int unsigned NOT NULL,
	`is_available` boolean NOT NULL DEFAULT true,
	`position` int NOT NULL DEFAULT 0,
	`image_key` varchar(512),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `dishes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `menus` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`name` json NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`position` int NOT NULL DEFAULT 0,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `menus_id` PRIMARY KEY(`id`),
	CONSTRAINT `menus_id_organization_uq` UNIQUE(`id`,`organization_id`)
);
--> statement-breakpoint
ALTER TABLE `restaurants` ADD CONSTRAINT `restaurants_id_organization_uq` UNIQUE(`id`,`organization_id`);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_menu_fk` FOREIGN KEY (`menu_id`,`organization_id`) REFERENCES `menus`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dishes` ADD CONSTRAINT `dishes_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dishes` ADD CONSTRAINT `dishes_category_fk` FOREIGN KEY (`category_id`,`organization_id`) REFERENCES `categories`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `menus` ADD CONSTRAINT `menus_organization_id_organization_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `menus` ADD CONSTRAINT `menus_restaurant_fk` FOREIGN KEY (`restaurant_id`,`organization_id`) REFERENCES `restaurants`(`id`,`organization_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `categories_organization_id_idx` ON `categories` (`organization_id`);--> statement-breakpoint
CREATE INDEX `categories_menu_position_idx` ON `categories` (`menu_id`,`organization_id`,`position`);--> statement-breakpoint
CREATE INDEX `dishes_organization_id_idx` ON `dishes` (`organization_id`);--> statement-breakpoint
CREATE INDEX `dishes_category_position_idx` ON `dishes` (`category_id`,`organization_id`,`position`);--> statement-breakpoint
CREATE INDEX `menus_organization_id_idx` ON `menus` (`organization_id`);--> statement-breakpoint
CREATE INDEX `menus_restaurant_position_idx` ON `menus` (`restaurant_id`,`organization_id`,`position`);