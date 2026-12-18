
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "answers": {
                  Row: {
                    "accepted": boolean,"body": string,"created_at": string,"id": string,"question_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted"?: boolean,"body": string,"created_at"?: string,"id"?: string,"question_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "accepted"?: boolean,"body"?: string,"created_at"?: string,"id"?: string,"question_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"data": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"batches": {
                  Row: {
                    "booking_url": string | null,"created_at": string,"currency": string,"end_date": string,"id": string,"operator_id": string,"price_minor": number,"seats_left": number,"seats_total": number,"start_date": string,"status": Database["public"]['Enums']["batch_status"],"trek_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_url"?: string | null,"created_at"?: string,"currency"?: string,"end_date": string,"id"?: string,"operator_id": string,"price_minor": number,"seats_left": number,"seats_total": number,"start_date": string,"status"?: Database["public"]['Enums']["batch_status"],"trek_id": string,"updated_at"?: string
                  }
                  Update: {
                    "booking_url"?: string | null,"created_at"?: string,"currency"?: string,"end_date"?: string,"id"?: string,"operator_id"?: string,"price_minor"?: number,"seats_left"?: number,"seats_total"?: number,"start_date"?: string,"status"?: Database["public"]['Enums']["batch_status"],"trek_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "batches_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "amount_minor": number,"batch_id": string,"cancelled_at": string | null,"commission_bps": number,"completed_at": string | null,"completed_confirmed_by": string | null,"completion_status": Database["public"]['Enums']["completion_status"],"contact_email": string | null,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"currency": string,"emergency_name": string | null,"emergency_phone": string | null,"hold_expires_at": string | null,"id": string,"needs_attention": boolean,"paid_at": string | null,"payable_now_minor": number,"payment_mode": Database["public"]['Enums']["payment_mode"],"payment_status": Database["public"]['Enums']["payment_status"],"provider": string | null,"provider_order_id": string | null,"provider_payment_id": string | null,"trekker_details": NonNullable<Json>,"trekkers_count": number,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"batch_id": string,"cancelled_at"?: string | null,"commission_bps": number,"completed_at"?: string | null,"completed_confirmed_by"?: string | null,"completion_status"?: Database["public"]['Enums']["completion_status"],"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency": string,"emergency_name"?: string | null,"emergency_phone"?: string | null,"hold_expires_at"?: string | null,"id"?: string,"needs_attention"?: boolean,"paid_at"?: string | null,"payable_now_minor"?: number,"payment_mode"?: Database["public"]['Enums']["payment_mode"],"payment_status"?: Database["public"]['Enums']["payment_status"],"provider"?: string | null,"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"trekker_details"?: NonNullable<Json>,"trekkers_count": number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "amount_minor"?: number,"batch_id"?: string,"cancelled_at"?: string | null,"commission_bps"?: number,"completed_at"?: string | null,"completed_confirmed_by"?: string | null,"completion_status"?: Database["public"]['Enums']["completion_status"],"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency"?: string,"emergency_name"?: string | null,"emergency_phone"?: string | null,"hold_expires_at"?: string | null,"id"?: string,"needs_attention"?: boolean,"paid_at"?: string | null,"payable_now_minor"?: number,"payment_mode"?: Database["public"]['Enums']["payment_mode"],"payment_status"?: Database["public"]['Enums']["payment_status"],"provider"?: string | null,"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"trekker_details"?: NonNullable<Json>,"trekkers_count"?: number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_completed_confirmed_by_fkey"
      columns: ["completed_confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "bookings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"certifications": {
                  Row: {
                    "created_at": string,"file_path": string | null,"id": string,"issuer": string,"type": Database["public"]['Enums']["cert_type"],"updated_at": string,"user_id": string,"verification_status": Database["public"]['Enums']["verification_status"],"verified_at": string | null,"verified_by": string | null,"year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_path"?: string | null,"id"?: string,"issuer": string,"type": Database["public"]['Enums']["cert_type"],"updated_at"?: string,"user_id": string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null,"year"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"file_path"?: string | null,"id"?: string,"issuer"?: string,"type"?: Database["public"]['Enums']["cert_type"],"updated_at"?: string,"user_id"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null,"year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "certifications_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"condition_reports": {
                  Row: {
                    "created_at": string,"id": string,"note": string | null,"observed_on": string,"snow": string | null,"trail_status": string | null,"trek_id": string,"user_id": string,"weather": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"note"?: string | null,"observed_on": string,"snow"?: string | null,"trail_status"?: string | null,"trek_id": string,"user_id": string,"weather"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"note"?: string | null,"observed_on"?: string,"snow"?: string | null,"trail_status"?: string | null,"trek_id"?: string,"user_id"?: string,"weather"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "condition_reports_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "condition_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"gear_clicks": {
                  Row: {
                    "created_at": string,"id": number,"partner_id": string,"trek_id": string | null,"user_id": string | null,"visitor_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"partner_id": string,"trek_id"?: string | null,"user_id"?: string | null,"visitor_hash"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"partner_id"?: string,"trek_id"?: string | null,"user_id"?: string | null,"visitor_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "gear_clicks_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "gear_partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gear_clicks_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gear_clicks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"gear_items": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gear_partner_applications": {
                  Row: {
                    "checks": (string)[],"city": string,"contact_email": string,"contact_name": string,"contact_phone": string,"created_at": string,"description": string | null,"id": string,"maps_url": string | null,"name": string,"partner_id": string | null,"region_id": string | null,"registration_info": string,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": string,"type": Database["public"]['Enums']["gear_partner_type"],"updated_at": string,"user_id": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "checks"?: (string)[],"city": string,"contact_email": string,"contact_name": string,"contact_phone": string,"created_at"?: string,"description"?: string | null,"id"?: string,"maps_url"?: string | null,"name": string,"partner_id"?: string | null,"region_id"?: string | null,"registration_info": string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"type": Database["public"]['Enums']["gear_partner_type"],"updated_at"?: string,"user_id"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "checks"?: (string)[],"city"?: string,"contact_email"?: string,"contact_name"?: string,"contact_phone"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"maps_url"?: string | null,"name"?: string,"partner_id"?: string | null,"region_id"?: string | null,"registration_info"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"type"?: Database["public"]['Enums']["gear_partner_type"],"updated_at"?: string,"user_id"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "gear_partner_applications_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "gear_partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gear_partner_applications_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"gear_partners": {
                  Row: {
                    "active": boolean,"affiliate_code": string | null,"city": string,"created_at": string,"id": string,"is_sample": boolean,"location": unknown,"name": string,"region_id": string | null,"type": Database["public"]['Enums']["gear_partner_type"],"updated_at": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"affiliate_code"?: string | null,"city": string,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"location"?: unknown,"name": string,"region_id"?: string | null,"type": Database["public"]['Enums']["gear_partner_type"],"updated_at"?: string,"url": string
                  }
                  Update: {
                    "active"?: boolean,"affiliate_code"?: string | null,"city"?: string,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"location"?: unknown,"name"?: string,"region_id"?: string | null,"type"?: Database["public"]['Enums']["gear_partner_type"],"updated_at"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gear_partners_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"gpx_tracks": {
                  Row: {
                    "created_at": string,"geojson": NonNullable<Json>,"id": string,"storage_path": string,"trek_id": string,"uploader_id": string | null,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"geojson": NonNullable<Json>,"id"?: string,"storage_path": string,"trek_id": string,"uploader_id"?: string | null,"verified"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"geojson"?: NonNullable<Json>,"id"?: string,"storage_path"?: string,"trek_id"?: string,"uploader_id"?: string | null,"verified"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "gpx_tracks_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gpx_tracks_uploader_id_fkey"
      columns: ["uploader_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"media": {
                  Row: {
                    "caption": string | null,"created_at": string,"id": string,"location": unknown,"taken_at": string | null,"trek_id": string,"type": Database["public"]['Enums']["media_type"],"uploader_id": string | null,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"id"?: string,"location"?: unknown,"taken_at"?: string | null,"trek_id": string,"type": Database["public"]['Enums']["media_type"],"uploader_id"?: string | null,"url": string
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"id"?: string,"location"?: unknown,"taken_at"?: string | null,"trek_id"?: string,"type"?: Database["public"]['Enums']["media_type"],"uploader_id"?: string | null,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "media_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "media_uploader_id_fkey"
      columns: ["uploader_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"operator_clicks": {
                  Row: {
                    "batch_id": string | null,"created_at": string,"id": number,"operator_id": string,"user_id": string | null,"visitor_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id"?: string | null,"created_at"?: string,"id"?: never,"operator_id": string,"user_id"?: string | null,"visitor_hash": string
                  }
                  Update: {
                    "batch_id"?: string | null,"created_at"?: string,"id"?: never,"operator_id"?: string,"user_id"?: string | null,"visitor_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "operator_clicks_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operator_clicks_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operator_clicks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"operator_documents": {
                  Row: {
                    "created_at": string,"file_name": string,"file_path": string,"id": string,"kind": string,"locked": boolean,"operator_id": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_name": string,"file_path": string,"id"?: string,"kind": string,"locked"?: boolean,"operator_id": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"file_name"?: string,"file_path"?: string,"id"?: string,"kind"?: string,"locked"?: boolean,"operator_id"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "operator_documents_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    }
                  ]
                },"operator_regions": {
                  Row: {
                    "operator_id": string,"region_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "operator_id": string,"region_id": string
                  }
                  Update: {
                    "operator_id"?: string,"region_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "operator_regions_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operator_regions_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"operator_safety": {
                  Row: {
                    "cancellation_policy": string | null,"carries_oxygen": boolean | null,"carries_sat_phone": boolean | null,"first_aid_level": string | null,"insurance_included": boolean | null,"leader_certifications": string | null,"max_batch_size": number | null,"operator_id": string,"trekkers_per_guide": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancellation_policy"?: string | null,"carries_oxygen"?: boolean | null,"carries_sat_phone"?: boolean | null,"first_aid_level"?: string | null,"insurance_included"?: boolean | null,"leader_certifications"?: string | null,"max_batch_size"?: number | null,"operator_id": string,"trekkers_per_guide"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "cancellation_policy"?: string | null,"carries_oxygen"?: boolean | null,"carries_sat_phone"?: boolean | null,"first_aid_level"?: string | null,"insurance_included"?: boolean | null,"leader_certifications"?: string | null,"max_batch_size"?: number | null,"operator_id"?: string,"trekkers_per_guide"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "operator_safety_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: true
      referencedRelation: "operators"
      referencedColumns: ["id"]
    }
                  ]
                },"operator_verification_checks": {
                  Row: {
                    "check_key": string,"checked_at": string,"checked_by": string | null,"note": string | null,"operator_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "check_key": string,"checked_at"?: string,"checked_by"?: string | null,"note"?: string | null,"operator_id": string
                  }
                  Update: {
                    "check_key"?: string,"checked_at"?: string,"checked_by"?: string | null,"note"?: string | null,"operator_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "operator_verification_checks_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    }
                  ]
                },"operators": {
                  Row: {
                    "booking_method": Database["public"]['Enums']["booking_method"],"booking_url": string | null,"business_address": string | null,"commission_bps": number,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"description": string | null,"id": string,"is_sample": boolean,"legal_name": string | null,"licence_info": string | null,"listed": boolean,"name": string,"rating_cache": number | null,"rating_count": number,"slug": string,"sponsored": boolean,"terms_accepted_at": string | null,"terms_version": string | null,"updated_at": string,"verification_requested_at": string | null,"verified": boolean,"verified_at": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_method"?: Database["public"]['Enums']["booking_method"],"booking_url"?: string | null,"business_address"?: string | null,"commission_bps"?: number,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_sample"?: boolean,"legal_name"?: string | null,"licence_info"?: string | null,"listed"?: boolean,"name": string,"rating_cache"?: number | null,"rating_count"?: number,"slug": string,"sponsored"?: boolean,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"verification_requested_at"?: string | null,"verified"?: boolean,"verified_at"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "booking_method"?: Database["public"]['Enums']["booking_method"],"booking_url"?: string | null,"business_address"?: string | null,"commission_bps"?: number,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_sample"?: boolean,"legal_name"?: string | null,"licence_info"?: string | null,"listed"?: boolean,"name"?: string,"rating_cache"?: number | null,"rating_count"?: number,"slug"?: string,"sponsored"?: boolean,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"verification_requested_at"?: string | null,"verified"?: boolean,"verified_at"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"display_name": string,"fitness_level": number | null,"handle": string,"home_city": string | null,"tier": Database["public"]['Enums']["user_tier"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"fitness_level"?: number | null,"handle": string,"home_city"?: string | null,"tier"?: Database["public"]['Enums']["user_tier"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"fitness_level"?: number | null,"handle"?: string,"home_city"?: string | null,"tier"?: Database["public"]['Enums']["user_tier"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"questions": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"trek_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"trek_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"trek_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "country_code": string,"created_at": string,"default_currency": string,"emergency_info": NonNullable<Json>,"id": string,"name": string,"parent_id": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code": string,"created_at"?: string,"default_currency"?: string,"emergency_info"?: NonNullable<Json>,"id"?: string,"name": string,"parent_id"?: string | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "country_code"?: string,"created_at"?: string,"default_currency"?: string,"emergency_info"?: NonNullable<Json>,"id"?: string,"name"?: string,"parent_id"?: string | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "regions_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"entity_id": string,"entity_type": string,"id": string,"reason": string,"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entity_id": string,"entity_type": string,"id"?: string,"reason": string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"entity_id"?: string,"entity_type"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string | null,"booking_id": string | null,"created_at": string,"id": string,"is_verified": boolean,"operator_id": string | null,"rating_food": number | null,"rating_guides": number | null,"rating_overall": number,"rating_safety": number | null,"trek_id": string,"trek_log_id": string | null,"trekked_on": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"booking_id"?: string | null,"created_at"?: string,"id"?: string,"is_verified"?: boolean,"operator_id"?: string | null,"rating_food"?: number | null,"rating_guides"?: number | null,"rating_overall": number,"rating_safety"?: number | null,"trek_id": string,"trek_log_id"?: string | null,"trekked_on"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"booking_id"?: string | null,"created_at"?: string,"id"?: string,"is_verified"?: boolean,"operator_id"?: string | null,"rating_food"?: number | null,"rating_guides"?: number | null,"rating_overall"?: number,"rating_safety"?: number | null,"trek_id"?: string,"trek_log_id"?: string | null,"trekked_on"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_trek_log_id_fkey"
      columns: ["trek_log_id"]
isOneToOne: false
      referencedRelation: "trek_logs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"saved_treks": {
                  Row: {
                    "created_at": string,"trek_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"trek_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"trek_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_treks_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_treks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"trek_days": {
                  Row: {
                    "created_at": string,"day_number": number,"description": string | null,"distance_km": number | null,"end_alt_m": number | null,"id": string,"start_alt_m": number | null,"title": string,"trek_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_number": number,"description"?: string | null,"distance_km"?: number | null,"end_alt_m"?: number | null,"id"?: string,"start_alt_m"?: number | null,"title": string,"trek_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"day_number"?: number,"description"?: string | null,"distance_km"?: number | null,"end_alt_m"?: number | null,"id"?: string,"start_alt_m"?: number | null,"title"?: string,"trek_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trek_days_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    }
                  ]
                },"trek_gear": {
                  Row: {
                    "gear_item_id": string,"note": string | null,"required": boolean,"trek_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gear_item_id": string,"note"?: string | null,"required"?: boolean,"trek_id": string
                  }
                  Update: {
                    "gear_item_id"?: string,"note"?: string | null,"required"?: boolean,"trek_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trek_gear_gear_item_id_fkey"
      columns: ["gear_item_id"]
isOneToOne: false
      referencedRelation: "gear_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trek_gear_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    }
                  ]
                },"trek_logs": {
                  Row: {
                    "booking_id": string | null,"created_at": string,"custom_name": string | null,"end_date": string,"evidence_path": string | null,"evidence_type": Database["public"]['Enums']["evidence_type"] | null,"id": string,"max_altitude_m": number | null,"operator_id": string | null,"start_date": string,"trek_id": string | null,"updated_at": string,"user_id": string,"verification_status": Database["public"]['Enums']["verification_status"],"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"created_at"?: string,"custom_name"?: string | null,"end_date": string,"evidence_path"?: string | null,"evidence_type"?: Database["public"]['Enums']["evidence_type"] | null,"id"?: string,"max_altitude_m"?: number | null,"operator_id"?: string | null,"start_date": string,"trek_id"?: string | null,"updated_at"?: string,"user_id": string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "booking_id"?: string | null,"created_at"?: string,"custom_name"?: string | null,"end_date"?: string,"evidence_path"?: string | null,"evidence_type"?: Database["public"]['Enums']["evidence_type"] | null,"id"?: string,"max_altitude_m"?: number | null,"operator_id"?: string | null,"start_date"?: string,"trek_id"?: string | null,"updated_at"?: string,"user_id"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trek_logs_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trek_logs_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trek_logs_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trek_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trek_logs_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"trek_revisions": {
                  Row: {
                    "base_updated_at": string | null,"created_at": string,"diff": NonNullable<Json>,"editor_id": string,"gpx_track_id": string | null,"id": string,"note": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"status": Database["public"]['Enums']["revision_status"],"trek_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_updated_at"?: string | null,"created_at"?: string,"diff": NonNullable<Json>,"editor_id": string,"gpx_track_id"?: string | null,"id"?: string,"note"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: Database["public"]['Enums']["revision_status"],"trek_id": string
                  }
                  Update: {
                    "base_updated_at"?: string | null,"created_at"?: string,"diff"?: NonNullable<Json>,"editor_id"?: string,"gpx_track_id"?: string | null,"id"?: string,"note"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: Database["public"]['Enums']["revision_status"],"trek_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trek_revisions_editor_id_fkey"
      columns: ["editor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trek_revisions_gpx_track_id_fkey"
      columns: ["gpx_track_id"]
isOneToOne: false
      referencedRelation: "gpx_tracks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trek_revisions_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trek_revisions_trek_id_fkey"
      columns: ["trek_id"]
isOneToOne: false
      referencedRelation: "treks"
      referencedColumns: ["id"]
    }
                  ]
                },"treks": {
                  Row: {
                    "access_text": string | null,"best_months": (number)[],"created_at": string,"created_by": string | null,"difficulty": number,"distance_km": number | null,"duration_days": number | null,"id": string,"is_sample": boolean,"max_altitude_m": number | null,"medical_help_text": string | null,"name": string,"network_text": string | null,"permits_text": string | null,"region_id": string,"review_note": string | null,"route": unknown,"safety_notes": string | null,"search": unknown,"slug": string,"start_point": unknown,"start_point_name": string | null,"status": Database["public"]['Enums']["trek_status"],"summary": string,"updated_at": string,"route_geojson": Json | null,"start_lnglat": Json | null
                  }
                  ComputedFields: "route_geojson" | "start_lnglat"
                  Insert: {
                    "access_text"?: string | null,"best_months"?: (number)[],"created_at"?: string,"created_by"?: string | null,"difficulty": number,"distance_km"?: number | null,"duration_days"?: number | null,"id"?: string,"is_sample"?: boolean,"max_altitude_m"?: number | null,"medical_help_text"?: string | null,"name": string,"network_text"?: string | null,"permits_text"?: string | null,"region_id": string,"review_note"?: string | null,"route"?: unknown,"safety_notes"?: string | null,"search"?: never,"slug": string,"start_point"?: unknown,"start_point_name"?: string | null,"status"?: Database["public"]['Enums']["trek_status"],"summary"?: string,"updated_at"?: string
                  }
                  Update: {
                    "access_text"?: string | null,"best_months"?: (number)[],"created_at"?: string,"created_by"?: string | null,"difficulty"?: number,"distance_km"?: number | null,"duration_days"?: number | null,"id"?: string,"is_sample"?: boolean,"max_altitude_m"?: number | null,"medical_help_text"?: string | null,"name"?: string,"network_text"?: string | null,"permits_text"?: string | null,"region_id"?: string,"review_note"?: string | null,"route"?: unknown,"safety_notes"?: string | null,"search"?: never,"slug"?: string,"start_point"?: unknown,"start_point_name"?: string | null,"status"?: Database["public"]['Enums']["trek_status"],"summary"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "treks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "treks_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"id": string,"operator_id": string | null,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"id"?: string,"operator_id"?: string | null,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"id"?: string,"operator_id"?: string | null,"role"?: Database["public"]['Enums']["staff_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "user_roles_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_operator_terms":
{ Args: { "p_operator_id": string,"p_terms_version": string }; Returns: string
                           },
"admin_metrics":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"approve_gear_partner_application":
{ Args: { "p_affiliate_code": string,"p_application_id": string,"p_checks": (string)[],"p_city": string,"p_lat": number,"p_lon": number,"p_name": string,"p_note": string,"p_region_id": string,"p_type": Database["public"]['Enums']["gear_partner_type"],"p_url": string }; Returns: string
                           },
"attach_payment_order":
{ Args: { "p_booking_id": string,"p_order_id": string,"p_provider": string }; Returns: undefined
                           },
"cancel_pending_booking":
{ Args: { "p_booking_id": string }; Returns: undefined
                           },
"confirm_booking_payment":
{ Args: { "p_order_id": string,"p_payment_id": string }; Returns: string
                           },
"confirm_mock_payment":
{ Args: { "p_booking_id": string }; Returns: string
                           },
"contribution_counts":
{ Args: { "p_user_id": string }; Returns: {
              "accepted_answers": number,"answers": number,"approved_edits": number,"condition_reports": number,"published_pages": number,"questions": number,"verified_gpx": number
            }[]
                           },
"create_booking":
{ Args: { "p_batch_id": string,"p_contact_name": string,"p_contact_phone": string,"p_emergency_name": string,"p_emergency_phone": string,"p_payment_mode": Database["public"]['Enums']["payment_mode"],"p_trekker_details": Json,"p_trekkers_count": number }; Returns: Json
                           },
"create_trek_draft":
{ Args: { "p_days": Json,"p_trek": Json }; Returns: Json
                           },
"delete_my_account":
{ Args: { "p_dry_run"?: boolean }; Returns: undefined
                           },
"gear_partners_for_trek":
{ Args: { "p_radius_km"?: number,"p_trek_id": string }; Returns: {
              "city": string,"distance_km": number,"id": string,"name": string,"type": Database["public"]['Enums']["gear_partner_type"]
            }[]
                           },
"operator_click_counts":
{ Args: { "p_days"?: number,"p_operator_id": string }; Returns: Json
                           },
"operator_click_totals":
{ Args: { "p_days"?: number }; Returns: {
              "clicks": number,"operator_id": string
            }[]
                           },
"record_gear_click":
{ Args: { "p_partner_id": string,"p_trek_id"?: string,"p_user_id"?: string,"p_visitor_hash": string }; Returns: boolean
                           },
"record_operator_click":
{ Args: { "p_batch_id"?: string,"p_operator_id": string,"p_user_id"?: string,"p_visitor_hash": string }; Returns: boolean
                           },
"register_operator":
{ Args: { "p_business_address"?: string,"p_contact_email": string,"p_contact_phone"?: string,"p_description": string,"p_legal_name"?: string,"p_licence_info": string,"p_name": string,"p_region_ids": (string)[],"p_terms_version"?: string,"p_website": string }; Returns: Json
                           },
"release_expired_holds":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"request_operator_verification":
{ Args: { "p_operator_id": string }; Returns: Json
                           },
"review_revision":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_revision_id": string }; Returns: Database["public"]['Enums']["revision_status"]
                           },
"review_trek_draft":
{ Args: { "p_note"?: string,"p_publish": boolean,"p_trek_id": string }; Returns: Database["public"]['Enums']["trek_status"]
                           },
"route_geojson":
{ Args: { "t": Omit<Database["public"]['Tables']["treks"]['Row'], Database["public"]['Tables']["treks"]['ComputedFields']> }; Returns: Json
                           },
"set_booking_completion":
{ Args: { "p_booking_id": string,"p_status": Database["public"]['Enums']["completion_status"] }; Returns: undefined
                           },
"start_lnglat":
{ Args: { "t": Omit<Database["public"]['Tables']["treks"]['Row'], Database["public"]['Tables']["treks"]['ComputedFields']> }; Returns: Json
                           }
          }
          Enums: {
            "batch_status": "open"|"full"|"closed"|"cancelled","booking_method": "contact"|"website"|"trekkerz","cert_type": "bmc"|"amc"|"wfr"|"other","completion_status": "pending"|"completed"|"no_show","evidence_type": "gpx"|"certificate"|"booking"|"photo","gear_partner_type": "rental"|"retail","media_type": "photo"|"video_link","payment_mode": "deposit"|"full","payment_status": "pending"|"paid"|"failed"|"refunded"|"expired"|"cancelled","report_status": "open"|"resolved"|"dismissed","revision_status": "pending"|"approved"|"rejected","staff_role": "operator_admin"|"moderator"|"admin","trek_status": "draft"|"published"|"archived","user_tier": "member"|"trekker"|"verified_trekker"|"trail_expert","verification_status": "self"|"pending"|"verified"|"rejected"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "batch_status": ["open", "full", "closed", "cancelled"],"booking_method": ["contact", "website", "trekkerz"],"cert_type": ["bmc", "amc", "wfr", "other"],"completion_status": ["pending", "completed", "no_show"],"evidence_type": ["gpx", "certificate", "booking", "photo"],"gear_partner_type": ["rental", "retail"],"media_type": ["photo", "video_link"],"payment_mode": ["deposit", "full"],"payment_status": ["pending", "paid", "failed", "refunded", "expired", "cancelled"],"report_status": ["open", "resolved", "dismissed"],"revision_status": ["pending", "approved", "rejected"],"staff_role": ["operator_admin", "moderator", "admin"],"trek_status": ["draft", "published", "archived"],"user_tier": ["member", "trekker", "verified_trekker", "trail_expert"],"verification_status": ["self", "pending", "verified", "rejected"]
          }
        }
} as const
