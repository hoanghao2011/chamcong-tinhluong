CREATE TABLE `advances` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`period_id` text NOT NULL,
	`tam_ung` integer DEFAULT 0 NOT NULL,
	`doanh_so` integer DEFAULT 0 NOT NULL,
	`pt_hoa_hong` text DEFAULT '0' NOT NULL,
	`hoa_hong_co_dinh` integer DEFAULT 0 NOT NULL,
	`tru_khac` integer DEFAULT 0 NOT NULL,
	`ghi_chu` text,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`period_id`) REFERENCES `payroll_periods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `advances_employee_id_period_id_unique` ON `advances` (`employee_id`,`period_id`);--> statement-breakpoint
CREATE TABLE `allowance_types` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`include_in_total_salary` integer DEFAULT true NOT NULL,
	`is_tax_exempt` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `allowance_types_code_unique` ON `allowance_types` (`code`);--> statement-breakpoint
CREATE TABLE `app_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`data_dir` text NOT NULL,
	`backup_dir_secondary` text,
	`auto_lock_minutes` integer DEFAULT 15 NOT NULL,
	`backup_zip_password_hash` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `attendance_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`meaning` text NOT NULL,
	`cong_coeff` text DEFAULT '0' NOT NULL,
	`phep_coeff` text DEFAULT '0' NOT NULL,
	`che_do_coeff` text DEFAULT '0' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_codes_code_unique` ON `attendance_codes` (`code`);--> statement-breakpoint
CREATE TABLE `attendance_days` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`date` text NOT NULL,
	`code` text NOT NULL,
	`source` text DEFAULT 'MANUAL' NOT NULL,
	`note` text,
	`created_by` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_days_employee_id_date_unique` ON `attendance_days` (`employee_id`,`date`);--> statement-breakpoint
CREATE TABLE `attendance_times` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`date` text NOT NULL,
	`time_in` text,
	`time_out` text,
	`source` text DEFAULT 'MANUAL' NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text,
	`old_value_json` text,
	`new_value_json` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `backups` (
	`id` text PRIMARY KEY NOT NULL,
	`file_path` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL,
	`size_bytes` integer DEFAULT 0 NOT NULL,
	`employees_count` integer DEFAULT 0 NOT NULL,
	`latest_period` text
);
--> statement-breakpoint
CREATE TABLE `company_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`ten_don_vi` text DEFAULT '' NOT NULL,
	`dia_chi` text DEFAULT '' NOT NULL,
	`mst` text DEFAULT '' NOT NULL,
	`dien_thoai` text DEFAULT '' NOT NULL,
	`nguoi_dai_dien_danh_xung` text DEFAULT 'Ông' NOT NULL,
	`nguoi_dai_dien_ten` text DEFAULT '' NOT NULL,
	`nguoi_dai_dien_chuc_vu` text DEFAULT '' NOT NULL,
	`ke_toan_truong` text DEFAULT '' NOT NULL,
	`nguoi_cham_cong` text DEFAULT '' NOT NULL,
	`nguoi_tinh_luong` text DEFAULT '' NOT NULL,
	`nhan_su` text DEFAULT '' NOT NULL,
	`noi_ky` text DEFAULT '' NOT NULL,
	`logo_path` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `contract_appendices` (
	`id` text PRIMARY KEY NOT NULL,
	`contract_id` text NOT NULL,
	`appendix_no` text NOT NULL,
	`sign_date` text NOT NULL,
	`effective_from` text NOT NULL,
	`note` text,
	FOREIGN KEY (`contract_id`) REFERENCES `contracts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `contracts` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`contract_no` text NOT NULL,
	`contract_type` text NOT NULL,
	`sign_date` text NOT NULL,
	`sign_place` text,
	`duration_months` integer,
	`start_date` text NOT NULL,
	`end_date` text,
	`file_path` text,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `employee_allowances` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`allowance_type_code` text NOT NULL,
	`amount` integer DEFAULT 0 NOT NULL,
	`effective_from` text NOT NULL,
	`contract_appendix_id` text,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_code` text NOT NULL,
	`full_name` text NOT NULL,
	`gender` text,
	`dob` text,
	`id_card_encrypted` text,
	`id_card_issue_date` text,
	`id_card_issue_place` text,
	`permanent_address` text,
	`contact_address` text,
	`phone` text,
	`tax_code` text,
	`social_insurance_no` text,
	`bank_account_encrypted` text,
	`bank_name` text,
	`bank_branch` text,
	`position` text,
	`department` text,
	`hired_date` text NOT NULL,
	`contract_duration_months` integer,
	`contract_no` text,
	`employment_type` text DEFAULT 'AUTO' NOT NULL,
	`participate_insurance` integer DEFAULT true NOT NULL,
	`dependents_count` integer DEFAULT 0 NOT NULL,
	`leave_balance_start_of_year` integer DEFAULT 0 NOT NULL,
	`resigned` integer DEFAULT false NOT NULL,
	`resigned_date` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `employees_employee_code_unique` ON `employees` (`employee_code`);--> statement-breakpoint
CREATE TABLE `formula_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`version_no` integer NOT NULL,
	`effective_from` text NOT NULL,
	`note` text,
	`created_by` text,
	`created_at` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `holidays` (
	`id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`date` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `holidays_date_unique` ON `holidays` (`date`);--> statement-breakpoint
CREATE TABLE `leave_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`min_months` integer NOT NULL,
	`max_months` integer,
	`leave_days` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `overtime_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`period_id` text NOT NULL,
	`hours` text DEFAULT '0' NOT NULL,
	`note` text,
	`entry_type` text DEFAULT 'MANUAL' NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`period_id`) REFERENCES `payroll_periods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `parameters` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`value` text NOT NULL,
	`unit` text,
	`effective_from` text NOT NULL,
	`ghi_chu` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parameters_code_effective_from_unique` ON `parameters` (`code`,`effective_from`);--> statement-breakpoint
CREATE TABLE `payroll_components` (
	`id` text PRIMARY KEY NOT NULL,
	`version_id` text NOT NULL,
	`code` text NOT NULL,
	`display_name` text NOT NULL,
	`formula` text NOT NULL,
	`group` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`show_in_payroll_table` integer DEFAULT true NOT NULL,
	`show_in_payslip` integer DEFAULT true NOT NULL,
	`round_mode` text DEFAULT 'ROUND' NOT NULL,
	`round_digits` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`version_id`) REFERENCES `formula_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `payroll_items` (
	`id` text PRIMARY KEY NOT NULL,
	`period_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`snapshot_json` text NOT NULL,
	`formula_version_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`period_id`) REFERENCES `payroll_periods`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`formula_version_id`) REFERENCES `formula_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payroll_items_employee_id_period_id_unique` ON `payroll_items` (`employee_id`,`period_id`);--> statement-breakpoint
CREATE TABLE `payroll_periods` (
	`id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`month` integer NOT NULL,
	`status` text DEFAULT 'OPEN' NOT NULL,
	`locked_at` text,
	`locked_by` text,
	`formula_version_id` text,
	FOREIGN KEY (`locked_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`formula_version_id`) REFERENCES `formula_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payroll_periods_year_month_unique` ON `payroll_periods` (`year`,`month`);--> statement-breakpoint
CREATE TABLE `salary_histories` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`snapshot_json` text NOT NULL,
	`contract_appendix_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `schema_version` (
	`id` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`applied_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tax_brackets` (
	`id` text PRIMARY KEY NOT NULL,
	`effective_from` text NOT NULL,
	`bac` integer NOT NULL,
	`muc_tran` integer,
	`thue_suat` text NOT NULL,
	`tru_nhanh` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `user_permissions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`module` text NOT NULL,
	`can_view` integer DEFAULT false NOT NULL,
	`can_edit` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_permissions_user_id_module_unique` ON `user_permissions` (`user_id`,`module`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text DEFAULT 'STAFF' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`must_change_password` integer DEFAULT false NOT NULL,
	`recovery_code_hash` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);