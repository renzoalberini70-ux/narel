
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "categories": {
                  Row: {
                    "active": boolean,"created_at": string,"default_sizes": (string)[],"id": string,"name": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"default_sizes"?: (string)[],"id"?: string,"name": string,"position"?: number,"slug": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"default_sizes"?: (string)[],"id"?: string,"name"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_events": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": number,"order_id": string,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"order_id": string,"text": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"order_id"?: string,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_item_units": {
                  Row: {
                    "group_label": string,"id": string,"order_item_id": string,"product_id": string | null,"size": string,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "group_label": string,"id"?: string,"order_item_id": string,"product_id"?: string | null,"size": string,"variant_id"?: string | null
                  }
                  Update: {
                    "group_label"?: string,"id"?: string,"order_item_id"?: string,"product_id"?: string | null,"size"?: string,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_units_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_item_units_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_item_units_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": string,"image": string | null,"name": string,"order_id": string,"position": number,"product_id": string | null,"qty": number,"size_label": string,"unit_price": number,"variant": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"image"?: string | null,"name": string,"order_id": string,"position"?: number,"product_id"?: string | null,"qty": number,"size_label": string,"unit_price": number,"variant"?: string
                  }
                  Update: {
                    "id"?: string,"image"?: string | null,"name"?: string,"order_id"?: string,"position"?: number,"product_id"?: string | null,"qty"?: number,"size_label"?: string,"unit_price"?: number,"variant"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "code": string,"created_at": string,"customer_dni": string,"customer_email": string,"customer_name": string,"customer_phone": string,"discount_pct": number,"extra_discount": number,"id": string,"internal_note": string,"mp_preference_id": string,"note": string,"origin": Database["public"]['Enums']["order_origin"],"paid_at": string | null,"price_rules": number,"payment_method": Database["public"]['Enums']["payment_method"],"receipt_at": string | null,"receipt_path": string,"shipping_address": string,"shipping_city": string,"shipping_cost": number,"shipping_method_id": string,"shipping_method_label": string,"shipping_pickup": boolean,"shipping_province": string,"shipping_zip": string,"status": Database["public"]['Enums']["order_status"],"stock_applied": boolean,"subtotal": number,"total": number,"tracking": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"customer_dni"?: string,"customer_email"?: string,"customer_name"?: string,"customer_phone"?: string,"discount_pct"?: number,"extra_discount"?: number,"id"?: string,"internal_note"?: string,"mp_preference_id"?: string,"note"?: string,"origin"?: Database["public"]['Enums']["order_origin"],"paid_at"?: string | null,"price_rules"?: number,"payment_method"?: Database["public"]['Enums']["payment_method"],"receipt_at"?: string | null,"receipt_path"?: string,"shipping_address"?: string,"shipping_city"?: string,"shipping_cost"?: number,"shipping_method_id"?: string,"shipping_method_label"?: string,"shipping_pickup"?: boolean,"shipping_province"?: string,"shipping_zip"?: string,"status"?: Database["public"]['Enums']["order_status"],"stock_applied"?: boolean,"subtotal"?: number,"total"?: number,"tracking"?: string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"customer_dni"?: string,"customer_email"?: string,"customer_name"?: string,"customer_phone"?: string,"discount_pct"?: number,"extra_discount"?: number,"id"?: string,"internal_note"?: string,"mp_preference_id"?: string,"note"?: string,"origin"?: Database["public"]['Enums']["order_origin"],"paid_at"?: string | null,"price_rules"?: number,"payment_method"?: Database["public"]['Enums']["payment_method"],"receipt_at"?: string | null,"receipt_path"?: string,"shipping_address"?: string,"shipping_city"?: string,"shipping_cost"?: number,"shipping_method_id"?: string,"shipping_method_label"?: string,"shipping_pickup"?: boolean,"shipping_province"?: string,"shipping_zip"?: string,"status"?: Database["public"]['Enums']["order_status"],"stock_applied"?: boolean,"subtotal"?: number,"total"?: number,"tracking"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_gateway_keys": {
                  Row: {
                    "id": boolean,"key_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"key_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: boolean,"key_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"installments": number,"method": string,"order_id": string,"provider": string,"provider_id": string,"status": string,"status_detail": string,"ticket_url": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"installments"?: number,"method"?: string,"order_id": string,"provider"?: string,"provider_id": string,"status": string,"status_detail"?: string,"ticket_url"?: string,"type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"installments"?: number,"method"?: string,"order_id"?: string,"provider"?: string,"provider_id"?: string,"status"?: string,"status_detail"?: string,"ticket_url"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"product_media": {
                  Row: {
                    "alt": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["media_kind"],"position": number,"product_id": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["media_kind"],"position"?: number,"product_id": string,"url": string
                  }
                  Update: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["media_kind"],"position"?: number,"product_id"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_media_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_set_items": {
                  Row: {
                    "group_label": string,"item_id": string,"position": number,"set_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_label": string,"item_id": string,"position"?: number,"set_id": string
                  }
                  Update: {
                    "group_label"?: string,"item_id"?: string,"position"?: number,"set_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_set_items_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_set_items_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "created_at": string,"group_label": string,"group_position": number,"id": string,"position": number,"product_id": string,"size": string,"stock": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_label"?: string,"group_position"?: number,"id"?: string,"position"?: number,"product_id": string,"size": string,"stock"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"group_label"?: string,"group_position"?: number,"id"?: string,"position"?: number,"product_id"?: string,"size"?: string,"stock"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"added_at": string,"category_id": string,"compare_at": number | null,"cost": number | null,"created_at": string,"description": string,"details": (string)[],"id": string,"installments": number | null,"model3d_url": string | null,"name": string,"price": number,"promo_id": string | null,"sku": string | null,"slug": string,"updated_at": string,"variant": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"added_at"?: string,"category_id": string,"compare_at"?: number | null,"cost"?: number | null,"created_at"?: string,"description"?: string,"details"?: (string)[],"id"?: string,"installments"?: number | null,"model3d_url"?: string | null,"name": string,"price": number,"promo_id"?: string | null,"sku"?: string | null,"slug": string,"updated_at"?: string,"variant"?: string
                  }
                  Update: {
                    "active"?: boolean,"added_at"?: string,"category_id"?: string,"compare_at"?: number | null,"cost"?: number | null,"created_at"?: string,"description"?: string,"details"?: (string)[],"id"?: string,"installments"?: number | null,"model3d_url"?: string | null,"name"?: string,"price"?: number,"promo_id"?: string | null,"sku"?: string | null,"slug"?: string,"updated_at"?: string,"variant"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_promo_id_fkey"
      columns: ["promo_id"]
isOneToOne: false
      referencedRelation: "promos"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"email": string,"id": string,"is_super": boolean,"name": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"email": string,"id": string,"is_super"?: boolean,"name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"id"?: string,"is_super"?: boolean,"name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mixed_combo": {
                  Row: { "active": boolean,"credit_surcharge": number,"debit_surcharge": number,"id": boolean,"promo_a": string,"promo_b": string,"title": string,"total": number,"updated_at": string }
                  ComputedFields: never
                  Insert: { "active"?: boolean,"credit_surcharge"?: number,"debit_surcharge"?: number,"id"?: boolean,"promo_a"?: string,"promo_b"?: string,"title"?: string,"total"?: number,"updated_at"?: string }
                  Update: { "active"?: boolean,"credit_surcharge"?: number,"debit_surcharge"?: number,"id"?: boolean,"promo_a"?: string,"promo_b"?: string,"title"?: string,"total"?: number,"updated_at"?: string }
                  Relationships: []
                },"promos": {
                  Row: {
                    "active": boolean,"created_at": string,"gallery": (string)[],"id": string,"image_position": string | null,"image_url": string | null,"kicker": string | null,"no_transfer_discount": boolean,"credit_surcharge": number,"debit_surcharge": number,"fixed_price": boolean,"position": number,"qty": number,"slug": string,"title": string,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"gallery"?: (string)[],"id"?: string,"image_position"?: string | null,"image_url"?: string | null,"kicker"?: string | null,"no_transfer_discount"?: boolean,"credit_surcharge"?: number,"debit_surcharge"?: number,"fixed_price"?: boolean,"position"?: number,"qty": number,"slug": string,"title": string,"total": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"gallery"?: (string)[],"id"?: string,"image_position"?: string | null,"image_url"?: string | null,"kicker"?: string | null,"no_transfer_discount"?: boolean,"credit_surcharge"?: number,"debit_surcharge"?: number,"fixed_price"?: boolean,"position"?: number,"qty"?: number,"slug"?: string,"title"?: string,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"return_events": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": number,"return_id": string,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"return_id": string,"text": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"return_id"?: string,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "return_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "return_events_return_id_fkey"
      columns: ["return_id"]
isOneToOne: false
      referencedRelation: "return_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"return_requests": {
                  Row: {
                    "code": string,"created_at": string,"dni": string,"email": string,"id": string,"internal_note": string,"name": string,"order_code": string,"phone": string,"purchase_date": string | null,"reason": string,"status": Database["public"]['Enums']["return_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"dni": string,"email": string,"id"?: string,"internal_note"?: string,"name": string,"order_code"?: string,"phone": string,"purchase_date"?: string | null,"reason"?: string,"status"?: Database["public"]['Enums']["return_status"],"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"dni"?: string,"email"?: string,"id"?: string,"internal_note"?: string,"name"?: string,"order_code"?: string,"phone"?: string,"purchase_date"?: string | null,"reason"?: string,"status"?: Database["public"]['Enums']["return_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shipping_postal_ranges": {
                  Row: {
                    "cp_from": number,"cp_to": number,"province": string,"zone": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cp_from": number,"cp_to": number,"province": string,"zone": number
                  }
                  Update: {
                    "cp_from"?: number,"cp_to"?: number,"province"?: string,"zone"?: number
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "announcements": (string)[],"featured_set_id": string | null,"free_shipping_from": number,"home_content": NonNullable<Json>,"home_sections": NonNullable<Json>,"id": boolean,"instagram_handle": string,"instagram_url": string,"low_stock_threshold": number,"max_installments": number,"new_days": number,"owner_name": string,"shipping_methods": NonNullable<Json>,"transfer_discount": number,"transfer_info": string,"updated_at": string,"video_drop_id": string | null,"whatsapp_display": string,"whatsapp_number": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcements"?: (string)[],"featured_set_id"?: string | null,"free_shipping_from"?: number,"home_content"?: NonNullable<Json>,"home_sections"?: NonNullable<Json>,"id"?: boolean,"instagram_handle"?: string,"instagram_url"?: string,"low_stock_threshold"?: number,"max_installments"?: number,"new_days"?: number,"owner_name"?: string,"shipping_methods"?: NonNullable<Json>,"transfer_discount"?: number,"transfer_info"?: string,"updated_at"?: string,"video_drop_id"?: string | null,"whatsapp_display"?: string,"whatsapp_number"?: string
                  }
                  Update: {
                    "announcements"?: (string)[],"featured_set_id"?: string | null,"free_shipping_from"?: number,"home_content"?: NonNullable<Json>,"home_sections"?: NonNullable<Json>,"id"?: boolean,"instagram_handle"?: string,"instagram_url"?: string,"low_stock_threshold"?: number,"max_installments"?: number,"new_days"?: number,"owner_name"?: string,"shipping_methods"?: NonNullable<Json>,"transfer_discount"?: number,"transfer_info"?: string,"updated_at"?: string,"video_drop_id"?: string | null,"whatsapp_display"?: string,"whatsapp_number"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_settings_featured_set_id_fkey"
      columns: ["featured_set_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "store_settings_video_drop_id_fkey"
      columns: ["video_drop_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"studio_photos": {
                  Row: {
                    "alt": string,"created_at": string,"id": string,"position": number,"section": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"position"?: number,"section": string,"url": string
                  }
                  Update: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"position"?: number,"section"?: string,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_delete_product":
{ Args: { "p_product_id": string }; Returns: undefined
                           },
"admin_move_category":
{ Args: { "p_dir": number,"p_slug": string }; Returns: undefined
                           },
"admin_save_drop_clock":
{ Args: { "p": Json }; Returns: undefined
                           },
"admin_save_home_highlights":
{ Args: { "p": Json }; Returns: undefined
                           },
"admin_save_order":
{ Args: { "p": Json,"p_id": string }; Returns: Json
                           },
"admin_save_product":
{ Args: { "p": Json }; Returns: Json
                           },
"admin_save_products":
{ Args: { "p_list": Json }; Returns: number
                           },
"admin_set_order_payment":
{ Args: { "p_id": string,"p_method": Database["public"]['Enums']["payment_method"] }; Returns: undefined
                           },
"admin_save_promo_photos":
{ Args: { "p_photos": (string)[],"p_position": string,"p_slug": string }; Returns: undefined
                           },
"admin_set_order_status":
{ Args: { "p_id": string,"p_status": Database["public"]['Enums']["order_status"],"p_tracking"?: string }; Returns: undefined
                           },
"admin_set_product_images":
{ Args: { "p_mode": string,"p_product_id": string,"p_urls": (string)[] }; Returns: undefined
                           },
"admin_set_lookbook_enabled":
{ Args: { "p_on": boolean }; Returns: undefined
                           },
"admin_set_promos_enabled":
{ Args: { "p_on": boolean }; Returns: undefined
                           },
"admin_set_return_status":
{ Args: { "p_id": string,"p_status": Database["public"]['Enums']["return_status"] }; Returns: undefined
                           },
"admin_update_stock":
{ Args: { "p_product_id": string,"p_stock": Json }; Returns: undefined
                           },
"apply_stock_map":
{ Args: { "p_product_id": string,"p_stock": Json }; Returns: undefined
                           },
"attach_transfer_receipt":
{ Args: { "p_code": string,"p_path": string }; Returns: undefined
                           },
"clean_text":
{ Args: { "p": string,"p_max": number }; Returns: string
                           },
"create_return":
{ Args: { "p": Json }; Returns: string
                           },
"create_web_order":
{ Args: { "p_code": string,"p_customer"?: Json,"p_items": Json }; Returns: Json
                           },
"gateway_order":
{ Args: { "p_code": string,"p_key": string }; Returns: Json
                           },
"gateway_record_payment":
{ Args: { "p": Json,"p_key": string }; Returns: string
                           },
"gateway_set_preference":
{ Args: { "p_code": string,"p_key": string,"p_preference_id": string }; Returns: undefined
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_superadmin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"order_change_status":
{ Args: { "p_extra"?: string,"p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: undefined
                           },
"order_log":
{ Args: { "p_order_id": string,"p_text": string }; Returns: undefined
                           },
"order_move_stock":
{ Args: { "p_order_id": string,"p_sign": number }; Returns: (string)[]
                           },
"order_recalc":
{ Args: { "p_order_id": string }; Returns: undefined
                           },
"order_set_items":
{ Args: { "p_allow_price": boolean,"p_items": Json,"p_only_active": boolean,"p_order_id": string }; Returns: undefined
                           },
"order_status_label":
{ Args: { "p_status": Database["public"]['Enums']["order_status"] }; Returns: string
                           },
"payment_status_label":
{ Args: { "p_status": string }; Returns: string
                           },
"product_stock_targets":
{ Args: { "p_product_id": string }; Returns: {
              "group_label": string,"group_pos": number,"size": string,"size_pos": number,"stock": number,"variant_id": string
            }[]
                           },
"random_code":
{ Args: { "p_len"?: number }; Returns: string
                           },
"receipt_upload_allowed":
{ Args: { "p_name": string }; Returns: boolean
                           },
"require_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_gateway_key":
{ Args: { "p_key": string }; Returns: undefined
                           },
"require_superadmin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"resolve_order_units":
{ Args: { "p_product_id": string,"p_size": string }; Returns: {
              "group_label": string,"product_id": string,"size": string,"variant_id": string
            }[]
                           },
"shipping_quote":
{ Args: { "p_zip": string }; Returns: Json
                           },
"shipping_zone":
{ Args: { "p_zip": string }; Returns: {
              "province": string,"zip": number,"zone": number
            }[]
                           },
"transfer_price":
{ Args: { "p_discount": number,"p_price": number }; Returns: number
                           },
"web_order_status":
{ Args: { "p_code": string }; Returns: Json
                           }
          }
          Enums: {
            "media_kind": "image"|"video","order_origin": "web"|"whatsapp"|"instagram"|"local","order_status": "esperando_pago"|"pagado"|"despachado"|"entregado"|"cancelado","payment_method": "a_definir"|"transferencia"|"efectivo"|"mercadopago"|"tarjeta"|"debito"|"credito","return_status": "pendiente"|"en_proceso"|"resuelto"|"rechazado","user_role": "user"|"admin"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "media_kind": ["image", "video"],"order_origin": ["web", "whatsapp", "instagram", "local"],"order_status": ["esperando_pago", "pagado", "despachado", "entregado", "cancelado"],"payment_method": ["a_definir", "transferencia", "efectivo", "mercadopago", "tarjeta", "debito", "credito"],"return_status": ["pendiente", "en_proceso", "resuelto", "rechazado"],"user_role": ["user", "admin"]
          }
        }
} as const
