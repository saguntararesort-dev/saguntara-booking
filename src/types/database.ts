export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "owner" | "manager" | "guest";
export type RoomCategory = "AC" | "NON_AC";
export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED"
  | "EXPIRED";
export type BookingSource = "ONLINE" | "WALK_IN" | "PHONE";
export type FoodCategory = "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA";
export type FoodOrderStatus = "PENDING" | "CONFIRMED" | "SERVED" | "CANCELLED";
export type MealSlot = "BREAKFAST" | "LUNCH" | "DINNER";
export type ExpenseCategory =
  | "GROCERY"
  | "SEAFOOD"
  | "ELECTRICITY"
  | "MAINTENANCE"
  | "STAFF"
  | "LAUNDRY"
  | "OTHER";
export type PreferredLanguage = "en" | "hi" | "mr";
export type GuestGender = "MALE" | "FEMALE" | "OTHER";
export type GuestIdType =
  | "AADHAAR"
  | "PASSPORT"
  | "DRIVING_LICENSE"
  | "VOTER_ID";

export type Database = {
  public: {
    Tables: {
      homestays: {
        Row: {
          id: string;
          name: string;
          slug: string;
          address: string;
          phone: string;
          email: string | null;
          tagline: string | null;
          hero_subtitle: string | null;
          latitude: number | null;
          longitude: number | null;
          google_maps_url: string | null;
          check_in_time: string;
          check_out_time: string;
          food_rules_en: string;
          food_rules_hi: string;
          food_rules_mr: string;
          booking_policy: string;
          cancellation_policy: string;
          terms_text: string;
          gst_enabled: boolean;
          gstin: string | null;
          google_review_url: string | null;
          ical_export_token: string | null;
          delete_pin_hash: string | null;
          per_kg_cooking_rate_paise: number;
          upi_id: string | null;
          upi_payee_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          address: string;
          phone: string;
          email?: string | null;
          tagline?: string | null;
          hero_subtitle?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          google_maps_url?: string | null;
          check_in_time?: string;
          check_out_time?: string;
          food_rules_en: string;
          food_rules_hi: string;
          food_rules_mr: string;
          booking_policy?: string;
          cancellation_policy?: string;
          terms_text?: string;
          gst_enabled?: boolean;
          gstin?: string | null;
          google_review_url?: string | null;
          ical_export_token?: string | null;
          delete_pin_hash?: string | null;
          per_kg_cooking_rate_paise?: number;
          upi_id?: string | null;
          upi_payee_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          address?: string;
          phone?: string;
          email?: string | null;
          tagline?: string | null;
          hero_subtitle?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          google_maps_url?: string | null;
          check_in_time?: string;
          check_out_time?: string;
          food_rules_en?: string;
          food_rules_hi?: string;
          food_rules_mr?: string;
          booking_policy?: string;
          cancellation_policy?: string;
          terms_text?: string;
          gst_enabled?: boolean;
          gstin?: string | null;
          google_review_url?: string | null;
          ical_export_token?: string | null;
          delete_pin_hash?: string | null;
          per_kg_cooking_rate_paise?: number;
          upi_id?: string | null;
          upi_payee_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          homestay_id: string | null;
          full_name: string;
          phone: string;
          email: string | null;
          address: string | null;
          id_type: string | null;
          id_number: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          homestay_id?: string | null;
          full_name: string;
          phone: string;
          email?: string | null;
          address?: string | null;
          id_type?: string | null;
          id_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string | null;
          full_name?: string;
          phone?: string;
          email?: string | null;
          address?: string | null;
          id_type?: string | null;
          id_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          phone: string | null;
          email: string | null;
          role: UserRole;
          preferred_language: PreferredLanguage;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          phone?: string | null;
          email?: string | null;
          role?: UserRole;
          preferred_language?: PreferredLanguage;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          phone?: string | null;
          email?: string | null;
          role?: UserRole;
          preferred_language?: PreferredLanguage;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          homestay_id: string;
          item_code: string | null;
          name: string;
          room_number: string;
          category: RoomCategory;
          room_category: "Standard" | "Deluxe" | "Family" | "Cottage";
          default_ac_mode: "AC" | "NON_AC";
          search_keywords: string | null;
          base_rate_paise: number;
          allow_ac_switch: boolean;
          non_ac_rate_paise: number | null;
          extra_adult_rate_paise: number;
          base_capacity: number;
          max_capacity: number;
          extra_bed_allowed: boolean;
          extra_bed_rate: number;
          show_on_booking_page: boolean;
          max_adults: number;
          max_children: number;
          amenities: string[];
          description: string | null;
          image_url: string | null;
          bed_type: "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS";
          bathroom_type: "ATTACHED_WESTERN" | "ATTACHED_INDIAN";
          has_balcony: boolean;
          weekend_rate_paise: number | null;
          discount_enabled: boolean;
          discount_percent: number;
          photos: Json;
          housekeeping_status: "CLEAN" | "DIRTY" | "INSPECTING";
          is_active: boolean;
          is_archived: boolean;
          deleted_at: string | null;
          deleted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          item_code?: string | null;
          name: string;
          room_number: string;
          category: RoomCategory;
          room_category?: "Standard" | "Deluxe" | "Family" | "Cottage";
          default_ac_mode?: "AC" | "NON_AC";
          search_keywords?: string | null;
          base_rate_paise: number;
          allow_ac_switch?: boolean;
          non_ac_rate_paise?: number | null;
          extra_adult_rate_paise?: number;
          base_capacity?: number;
          max_capacity?: number;
          extra_bed_allowed?: boolean;
          extra_bed_rate?: number;
          show_on_booking_page?: boolean;
          max_adults?: number;
          max_children?: number;
          amenities?: string[];
          description?: string | null;
          image_url?: string | null;
          bed_type?: "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS";
          bathroom_type?: "ATTACHED_WESTERN" | "ATTACHED_INDIAN";
          has_balcony?: boolean;
          weekend_rate_paise?: number | null;
          discount_enabled?: boolean;
          discount_percent?: number;
          photos?: Json;
          housekeeping_status?: "CLEAN" | "DIRTY" | "INSPECTING";
          is_active?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          item_code?: string | null;
          name?: string;
          room_number?: string;
          category?: RoomCategory;
          room_category?: "Standard" | "Deluxe" | "Family" | "Cottage";
          default_ac_mode?: "AC" | "NON_AC";
          search_keywords?: string | null;
          base_rate_paise?: number;
          allow_ac_switch?: boolean;
          non_ac_rate_paise?: number | null;
          extra_adult_rate_paise?: number;
          base_capacity?: number;
          max_capacity?: number;
          extra_bed_allowed?: boolean;
          extra_bed_rate?: number;
          show_on_booking_page?: boolean;
          max_adults?: number;
          max_children?: number;
          amenities?: string[];
          description?: string | null;
          image_url?: string | null;
          bed_type?: "KING" | "QUEEN" | "TWIN" | "EXTRA_MATTRESS";
          bathroom_type?: "ATTACHED_WESTERN" | "ATTACHED_INDIAN";
          has_balcony?: boolean;
          weekend_rate_paise?: number | null;
          discount_enabled?: boolean;
          discount_percent?: number;
          photos?: Json;
          housekeeping_status?: "CLEAN" | "DIRTY" | "INSPECTING";
          is_active?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_homestay_id_fkey";
            columns: ["homestay_id"];
            referencedRelation: "homestays";
            referencedColumns: ["id"];
          },
        ];
      };
      seasonal_pricing: {
        Row: {
          id: string;
          room_id: string;
          label: string;
          start_date: string;
          end_date: string;
          nightly_rate_paise: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          label: string;
          start_date: string;
          end_date: string;
          nightly_rate_paise: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          label?: string;
          start_date?: string;
          end_date?: string;
          nightly_rate_paise?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seasonal_pricing_room_id_fkey";
            columns: ["room_id"];
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          id: string;
          booking_code: string;
          homestay_id: string;
          room_id: string;
          customer_id: string | null;
          guest_id: string | null;
          guest_name: string;
          guest_phone: string;
          guest_email: string | null;
          check_in_date: string;
          check_out_date: string;
          adults: number;
          children: number;
          status: BookingStatus;
          source: BookingSource;
          room_total_paise: number;
          food_total_paise: number;
          extra_charges_paise: number;
          discount_paise: number;
          advance_amount_paise: number;
          advance_paid_paise: number;
          final_balance_paise: number;
          bill_status: "DRAFT" | "FINALIZED";
          bill_updated_at: string;
          idempotency_key: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          lock_expires_at: string | null;
          notes: string | null;
          policy_version: string;
          is_peak_season: boolean;
          policy_accepted_at: string | null;
          guest_ip_address: string | null;
          user_agent: string | null;
          convenience_fee_paise: number;
          refund_amount_paise: number;
          refund_status: "NONE" | "PENDING" | "PROCESSED" | "FAILED";
          razorpay_refund_id: string | null;
          extra_mattress_qty: number;
          driver_stay_included: boolean;
          security_deposit_paise: number;
          is_locked: boolean;
          is_archived: boolean;
          deleted_at: string | null;
          deleted_by: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          booking_code: string;
          homestay_id: string;
          room_id: string;
          customer_id?: string | null;
          guest_id?: string | null;
          guest_name: string;
          guest_phone: string;
          guest_email?: string | null;
          check_in_date: string;
          check_out_date: string;
          adults: number;
          children?: number;
          status?: BookingStatus;
          source?: BookingSource;
          room_total_paise: number;
          food_total_paise?: number;
          extra_charges_paise?: number;
          discount_paise?: number;
          advance_amount_paise: number;
          advance_paid_paise?: number;
          final_balance_paise?: number;
          bill_status?: "DRAFT" | "FINALIZED";
          bill_updated_at?: string;
          idempotency_key?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          lock_expires_at?: string | null;
          notes?: string | null;
          policy_version?: string;
          is_peak_season?: boolean;
          policy_accepted_at?: string | null;
          guest_ip_address?: string | null;
          user_agent?: string | null;
          convenience_fee_paise?: number;
          refund_amount_paise?: number;
          refund_status?: "NONE" | "PENDING" | "PROCESSED" | "FAILED";
          razorpay_refund_id?: string | null;
          extra_mattress_qty?: number;
          driver_stay_included?: boolean;
          security_deposit_paise?: number;
          is_locked?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          booking_code?: string;
          homestay_id?: string;
          room_id?: string;
          guest_id?: string | null;
          guest_name?: string;
          guest_phone?: string;
          guest_email?: string | null;
          check_in_date?: string;
          check_out_date?: string;
          adults?: number;
          children?: number;
          status?: BookingStatus;
          source?: BookingSource;
          room_total_paise?: number;
          food_total_paise?: number;
          extra_charges_paise?: number;
          discount_paise?: number;
          advance_amount_paise?: number;
          advance_paid_paise?: number;
          final_balance_paise?: number;
          bill_status?: "DRAFT" | "FINALIZED";
          bill_updated_at?: string;
          idempotency_key?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          lock_expires_at?: string | null;
          notes?: string | null;
          policy_version?: string;
          is_peak_season?: boolean;
          policy_accepted_at?: string | null;
          guest_ip_address?: string | null;
          user_agent?: string | null;
          convenience_fee_paise?: number;
          refund_amount_paise?: number;
          refund_status?: "NONE" | "PENDING" | "PROCESSED" | "FAILED";
          razorpay_refund_id?: string | null;
          extra_mattress_qty?: number;
          driver_stay_included?: boolean;
          security_deposit_paise?: number;
          is_locked?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_homestay_id_fkey";
            columns: ["homestay_id"];
            referencedRelation: "homestays";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_room_id_fkey";
            columns: ["room_id"];
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_guest_id_fkey";
            columns: ["guest_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      guest_kyc_police: {
        Row: {
          id: string;
          booking_id: string;
          full_name: string;
          age: number;
          gender: GuestGender;
          phone: string;
          address: string;
          city: string;
          state: string;
          nationality: string;
          id_type: GuestIdType;
          id_number_masked: string;
          id_holder_name: string | null;
          check_in_date: string | null;
          verification_status: "PENDING" | "VERIFIED" | "FLAGGED";
          name_mismatch_warning: boolean;
          coming_from: string;
          going_to: string;
          purpose_of_visit: string;
          verified_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          full_name: string;
          age: number;
          gender: GuestGender;
          phone: string;
          address: string;
          city: string;
          state: string;
          nationality?: string;
          id_type: GuestIdType;
          id_number_masked: string;
          id_holder_name?: string | null;
          check_in_date?: string | null;
          verification_status?: "PENDING" | "VERIFIED" | "FLAGGED";
          name_mismatch_warning?: boolean;
          coming_from: string;
          going_to: string;
          purpose_of_visit?: string;
          verified_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          full_name?: string;
          age?: number;
          gender?: GuestGender;
          phone?: string;
          address?: string;
          city?: string;
          state?: string;
          nationality?: string;
          id_type?: GuestIdType;
          id_number_masked?: string;
          id_holder_name?: string | null;
          check_in_date?: string | null;
          verification_status?: "PENDING" | "VERIFIED" | "FLAGGED";
          name_mismatch_warning?: boolean;
          coming_from?: string;
          going_to?: string;
          purpose_of_visit?: string;
          verified_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "guest_kyc_police_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      food_menu: {
        Row: {
          id: string;
          homestay_id: string;
          name_en: string;
          name_hi: string;
          name_mr: string;
          description_en: string | null;
          category: FoodCategory;
          price_paise: number;
          is_custom_request: boolean;
          is_available: boolean;
          item_type: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
          cuisine_type: "MALVANI_AUTHENTIC" | "INDIAN" | "CHINESE" | "BEVERAGE" | "OTHER" | null;
          meal_slot: "NASHTA" | "LUNCH" | "DINNER" | "SNACKS" | "ALL_DAY" | null;
          unit: "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER" | "GLASS" | "THALI" | "CUP" | "NIGHT";
          pieces_or_portion: string | null;
          purchase_price_paise: number;
          current_stock: number;
          low_stock_limit: number;
          supplier_name: string | null;
          barcode: string | null;
          item_code: string | null;
          is_price_editable: boolean;
          manual_price_on_bill: boolean;
          search_keywords: string | null;
          sub_category: string | null;
          prep_time_mins: number;
          image_url: string | null;
          show_on_booking_site: boolean;
          show_on_booking_page: boolean;
          is_archived: boolean;
          deleted_at: string | null;
          deleted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          name_en: string;
          name_hi: string;
          name_mr: string;
          description_en?: string | null;
          category: FoodCategory;
          price_paise: number;
          is_custom_request?: boolean;
          is_available?: boolean;
          item_type?: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
          cuisine_type?: "MALVANI_AUTHENTIC" | "INDIAN" | "CHINESE" | "BEVERAGE" | "OTHER" | null;
          meal_slot?: "NASHTA" | "LUNCH" | "DINNER" | "SNACKS" | "ALL_DAY" | null;
          unit?: "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER" | "GLASS" | "THALI" | "CUP" | "NIGHT";
          pieces_or_portion?: string | null;
          purchase_price_paise?: number;
          current_stock?: number;
          low_stock_limit?: number;
          supplier_name?: string | null;
          barcode?: string | null;
          item_code?: string | null;
          is_price_editable?: boolean;
          manual_price_on_bill?: boolean;
          search_keywords?: string | null;
          sub_category?: string | null;
          prep_time_mins?: number;
          image_url?: string | null;
          show_on_booking_site?: boolean;
          show_on_booking_page?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          name_en?: string;
          name_hi?: string;
          name_mr?: string;
          description_en?: string | null;
          category?: FoodCategory;
          price_paise?: number;
          is_custom_request?: boolean;
          is_available?: boolean;
          item_type?: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
          cuisine_type?: "MALVANI_AUTHENTIC" | "INDIAN" | "CHINESE" | "BEVERAGE" | "OTHER" | null;
          meal_slot?: "NASHTA" | "LUNCH" | "DINNER" | "SNACKS" | "ALL_DAY" | null;
          unit?: "PLATE" | "BOTTLE" | "CAN" | "PIECE" | "PACK" | "KG" | "LITER" | "GLASS" | "THALI" | "CUP" | "NIGHT";
          pieces_or_portion?: string | null;
          purchase_price_paise?: number;
          current_stock?: number;
          low_stock_limit?: number;
          supplier_name?: string | null;
          barcode?: string | null;
          item_code?: string | null;
          is_price_editable?: boolean;
          manual_price_on_bill?: boolean;
          search_keywords?: string | null;
          sub_category?: string | null;
          prep_time_mins?: number;
          image_url?: string | null;
          show_on_booking_site?: boolean;
          show_on_booking_page?: boolean;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "food_menu_homestay_id_fkey";
            columns: ["homestay_id"];
            referencedRelation: "homestays";
            referencedColumns: ["id"];
          },
        ];
      };
      food_orders: {
        Row: {
          id: string;
          booking_id: string;
          customer_id: string | null;
          menu_item_id: string | null;
          item_name_snapshot: string;
          category: FoodCategory;
          quantity: number;
          unit_price_paise: number;
          total_price_paise: number;
          weight_kg: number | null;
          is_cooking_service: boolean;
          is_custom_request: boolean;
          custom_notes: string | null;
          meal_slot: MealSlot;
          scheduled_for: string;
          order_date: string;
          status: FoodOrderStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          customer_id?: string | null;
          menu_item_id?: string | null;
          item_name_snapshot: string;
          category: FoodCategory;
          quantity: number;
          unit_price_paise: number;
          total_price_paise: number;
          weight_kg?: number | null;
          is_cooking_service?: boolean;
          is_custom_request?: boolean;
          custom_notes?: string | null;
          meal_slot: MealSlot;
          scheduled_for: string;
          order_date?: string;
          status?: FoodOrderStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          menu_item_id?: string | null;
          item_name_snapshot?: string;
          category?: FoodCategory;
          quantity?: number;
          unit_price_paise?: number;
          total_price_paise?: number;
          is_custom_request?: boolean;
          custom_notes?: string | null;
          meal_slot?: MealSlot;
          scheduled_for?: string;
          order_date?: string;
          status?: FoodOrderStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "food_orders_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "food_orders_menu_item_id_fkey";
            columns: ["menu_item_id"];
            referencedRelation: "food_menu";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          id: string;
          booking_id: string;
          customer_id: string | null;
          invoice_number: string;
          template_id: "COASTAL_CLASSIC" | "MINIMAL_MODERN" | "WARM_KONKAN";
          status: "DRAFT" | "FINALIZED";
          snapshot_json: Json;
          edited_by: string | null;
          edited_at: string;
          finalized_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          customer_id?: string | null;
          invoice_number: string;
          template_id?: "COASTAL_CLASSIC" | "MINIMAL_MODERN" | "WARM_KONKAN";
          status?: "DRAFT" | "FINALIZED";
          snapshot_json?: Json;
          edited_by?: string | null;
          edited_at?: string;
          finalized_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          customer_id?: string | null;
          invoice_number?: string;
          template_id?: "COASTAL_CLASSIC" | "MINIMAL_MODERN" | "WARM_KONKAN";
          status?: "DRAFT" | "FINALIZED";
          snapshot_json?: Json;
          edited_by?: string | null;
          edited_at?: string;
          finalized_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          homestay_id: string;
          category: ExpenseCategory;
          description: string;
          amount_paise: number;
          expense_date: string;
          recorded_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          category: ExpenseCategory;
          description: string;
          amount_paise: number;
          expense_date: string;
          recorded_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          category?: ExpenseCategory;
          description?: string;
          amount_paise?: number;
          expense_date?: string;
          recorded_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_homestay_id_fkey";
            columns: ["homestay_id"];
            referencedRelation: "homestays";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_recorded_by_fkey";
            columns: ["recorded_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      property_media: {
        Row: {
          id: string;
          homestay_id: string;
          category: "ROOMS" | "BATHROOM" | "BALCONY" | "BEACH" | "KITCHEN" | "VIDEO";
          media_type: "PHOTO" | "VIDEO";
          title: string;
          subtitle: string | null;
          media_url: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          category: "ROOMS" | "BATHROOM" | "BALCONY" | "BEACH" | "KITCHEN" | "VIDEO";
          media_type: "PHOTO" | "VIDEO";
          title: string;
          subtitle?: string | null;
          media_url: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          category?: "ROOMS" | "BATHROOM" | "BALCONY" | "BEACH" | "KITCHEN" | "VIDEO";
          media_type?: "PHOTO" | "VIDEO";
          title?: string;
          subtitle?: string | null;
          media_url?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "property_media_homestay_id_fkey";
            columns: ["homestay_id"];
            referencedRelation: "homestays";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          booking_id: string;
          payment_type: "ADVANCE" | "BALANCE" | "REFUND" | "ADJUSTMENT";
          mode: "CASH" | "RAZORPAY_ONLINE" | "UPI_QR";
          status: "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED";
          base_amount_paise: number;
          convenience_fee_paise: number;
          gross_amount_paise: number;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          razorpay_payment_link_id: string | null;
          razorpay_refund_id: string | null;
          webhook_event_id: string | null;
          utr_reference: string | null;
          verified_at: string | null;
          notes: string | null;
          recorded_by: string | null;
          idempotency_key: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          payment_type: "ADVANCE" | "BALANCE" | "REFUND" | "ADJUSTMENT";
          mode: "CASH" | "RAZORPAY_ONLINE" | "UPI_QR";
          status?: "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED";
          base_amount_paise: number;
          convenience_fee_paise?: number;
          gross_amount_paise: number;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_payment_link_id?: string | null;
          razorpay_refund_id?: string | null;
          webhook_event_id?: string | null;
          utr_reference?: string | null;
          verified_at?: string | null;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          payment_type?: "ADVANCE" | "BALANCE" | "REFUND" | "ADJUSTMENT";
          mode?: "CASH" | "RAZORPAY_ONLINE" | "UPI_QR";
          status?: "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED";
          base_amount_paise?: number;
          convenience_fee_paise?: number;
          gross_amount_paise?: number;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          razorpay_payment_link_id?: string | null;
          razorpay_refund_id?: string | null;
          webhook_event_id?: string | null;
          utr_reference?: string | null;
          verified_at?: string | null;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      webhook_events: {
        Row: {
          event_id: string;
          event_type: string;
          payload: Json;
          processed_at: string;
        };
        Insert: {
          event_id: string;
          event_type: string;
          payload: Json;
          processed_at?: string;
        };
        Update: {
          event_id?: string;
          event_type?: string;
          payload?: Json;
          processed_at?: string;
        };
        Relationships: [];
      };
      custom_amenities: {
        Row: {
          id: string;
          homestay_id: string;
          label: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          label: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          label?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      wholesalers: {
        Row: {
          id: string;
          homestay_id: string;
          name: string;
          phone: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          name: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          name?: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_waste_logs: {
        Row: {
          id: string;
          homestay_id: string;
          menu_item_id: string;
          log_date: string;
          ordered_qty: number;
          billed_qty: number;
          wasted_qty: number;
          home_use_qty: number;
          loss_amount_paise: number;
          notes: string | null;
          recorded_by: string | null;
          idempotency_key: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          menu_item_id: string;
          log_date: string;
          ordered_qty?: number;
          billed_qty?: number;
          wasted_qty?: number;
          home_use_qty?: number;
          loss_amount_paise?: number;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          menu_item_id?: string;
          log_date?: string;
          ordered_qty?: number;
          billed_qty?: number;
          wasted_qty?: number;
          home_use_qty?: number;
          loss_amount_paise?: number;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      booking_rooms: {
        Row: {
          id: string;
          booking_id: string;
          room_id: string;
          check_in_date: string;
          check_out_date: string;
          nightly_rate_paise: number;
          selected_mode: "AC" | "NON_AC";
          status: BookingStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          room_id: string;
          check_in_date: string;
          check_out_date: string;
          nightly_rate_paise: number;
          selected_mode?: "AC" | "NON_AC";
          status?: BookingStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          room_id?: string;
          check_in_date?: string;
          check_out_date?: string;
          nightly_rate_paise?: number;
          selected_mode?: "AC" | "NON_AC";
          status?: BookingStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      supplier_payables: {
        Row: {
          id: string;
          homestay_id: string;
          supplier_name: string;
          amount_paise: number;
          paid_paise: number;
          due_date: string | null;
          status: "UNPAID" | "PARTIAL" | "PAID";
          notes: string | null;
          is_archived: boolean;
          deleted_at: string | null;
          deleted_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          supplier_name: string;
          amount_paise: number;
          paid_paise?: number;
          due_date?: string | null;
          status?: "UNPAID" | "PARTIAL" | "PAID";
          notes?: string | null;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          supplier_name?: string;
          amount_paise?: number;
          paid_paise?: number;
          due_date?: string | null;
          status?: "UNPAID" | "PARTIAL" | "PAID";
          notes?: string | null;
          is_archived?: boolean;
          deleted_at?: string | null;
          deleted_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          id: string;
          booking_id: string;
          payment_id: string | null;
          razorpay_refund_id: string | null;
          amount_paise: number;
          status: "PENDING" | "PROCESSED" | "FAILED";
          reason: string;
          initiated_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          payment_id?: string | null;
          razorpay_refund_id?: string | null;
          amount_paise: number;
          status?: "PENDING" | "PROCESSED" | "FAILED";
          reason: string;
          initiated_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          payment_id?: string | null;
          razorpay_refund_id?: string | null;
          amount_paise?: number;
          status?: "PENDING" | "PROCESSED" | "FAILED";
          reason?: string;
          initiated_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      external_calendar_blocks: {
        Row: {
          id: string;
          homestay_id: string;
          room_id: string;
          source: string;
          external_uid: string;
          summary: string | null;
          start_date: string;
          end_date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id: string;
          room_id: string;
          source?: string;
          external_uid: string;
          summary?: string | null;
          start_date: string;
          end_date: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string;
          room_id?: string;
          source?: string;
          external_uid?: string;
          summary?: string | null;
          start_date?: string;
          end_date?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          homestay_id: string | null;
          actor_id: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string;
          reason: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          homestay_id?: string | null;
          actor_id?: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string;
          reason: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          homestay_id?: string | null;
          actor_id?: string | null;
          actor_role?: string;
          action?: string;
          entity_type?: string;
          entity_id?: string;
          reason?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      get_owner_profit_summary: {
        Args: {
          p_start_date: string;
          p_end_date: string;
        };
        Returns: {
          room_revenue_paise: number;
          food_revenue_paise: number;
          total_revenue_paise: number;
          total_expenses_paise: number;
          net_profit_paise: number;
        }[];
      };
      confirm_razorpay_payment_atomic: {
        Args: {
          p_booking_id: string;
          p_amount_paise: number;
          p_razorpay_order_id: string | null;
          p_razorpay_payment_id: string | null;
          p_razorpay_link_id: string | null;
          p_webhook_event_id: string | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      user_role: UserRole;
      room_category: RoomCategory;
      booking_status: BookingStatus;
      booking_source: BookingSource;
      food_category: FoodCategory;
      food_order_status: FoodOrderStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
