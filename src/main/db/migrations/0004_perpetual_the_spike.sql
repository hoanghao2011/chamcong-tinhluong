CREATE TABLE `tax_returns` (
	`id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`quarter` integer NOT NULL,
	`form_code` text NOT NULL,
	`lan_khai` integer DEFAULT 0 NOT NULL,
	`indicators_json` text NOT NULL,
	`ngay_nop` text NOT NULL,
	`created_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tax_returns_year_quarter_lan_khai_unique` ON `tax_returns` (`year`,`quarter`,`lan_khai`);