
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
                    "active": boolean,"created_at": string,"id": string,"name": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"position"?: number,"slug": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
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
                    "id": string,"line_total": number | null,"line_total_transfer": number | null,"order_id": string,"position": number,"product_id": string | null,"product_name": string,"product_variant": string,"qty": number,"size_label": string,"unit_price": number,"unit_price_transfer": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"line_total"?: never,"line_total_transfer"?: never,"order_id": string,"position"?: number,"product_id"?: string | null,"product_name": string,"product_variant"?: string,"qty": number,"size_label"?: string,"unit_price": number,"unit_price_transfer": number
                  }
                  Update: {
                    "id"?: string,"line_total"?: never,"line_total_transfer"?: never,"order_id"?: string,"position"?: number,"product_id"?: string | null,"product_name"?: string,"product_variant"?: string,"qty"?: number,"size_label"?: string,"unit_price"?: number,"unit_price_transfer"?: number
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
                    "admin_notes": string | null,"cancelled_at": string | null,"code": string | null,"confirmed_at": string | null,"created_at": string,"customer_email": string | null,"customer_name": string,"customer_notes": string | null,"customer_phone": string,"delivered_at": string | null,"free_shipping": boolean,"id": string,"number": number,"payment_method": Database["public"]['Enums']["payment_method"],"shipped_at": string | null,"shipping_address": string | null,"shipping_cost": number | null,"shipping_method": Database["public"]['Enums']["shipping_method"],"status": Database["public"]['Enums']["order_status"],"stock_applied": boolean,"subtotal_list": number,"subtotal_transfer": number,"total": number,"transfer_discount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"cancelled_at"?: string | null,"code"?: never,"confirmed_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_name": string,"customer_notes"?: string | null,"customer_phone": string,"delivered_at"?: string | null,"free_shipping"?: boolean,"id"?: string,"number"?: never,"payment_method": Database["public"]['Enums']["payment_method"],"shipped_at"?: string | null,"shipping_address"?: string | null,"shipping_cost"?: number | null,"shipping_method": Database["public"]['Enums']["shipping_method"],"status"?: Database["public"]['Enums']["order_status"],"stock_applied"?: boolean,"subtotal_list"?: number,"subtotal_transfer"?: number,"total"?: number,"transfer_discount": number,"updated_at"?: string
                  }
                  Update: {
                    "admin_notes"?: string | null,"cancelled_at"?: string | null,"code"?: never,"confirmed_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_name"?: string,"customer_notes"?: string | null,"customer_phone"?: string,"delivered_at"?: string | null,"free_shipping"?: boolean,"id"?: string,"number"?: never,"payment_method"?: Database["public"]['Enums']["payment_method"],"shipped_at"?: string | null,"shipping_address"?: string | null,"shipping_cost"?: number | null,"shipping_method"?: Database["public"]['Enums']["shipping_method"],"status"?: Database["public"]['Enums']["order_status"],"stock_applied"?: boolean,"subtotal_list"?: number,"subtotal_transfer"?: number,"total"?: number,"transfer_discount"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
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
                    "active": boolean,"added_at": string,"category_id": string,"compare_at": number | null,"created_at": string,"description": string,"id": string,"installments": number | null,"model3d_url": string | null,"name": string,"price": number,"promo_id": string | null,"slug": string,"sold_out": boolean,"updated_at": string,"variant": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"added_at"?: string,"category_id": string,"compare_at"?: number | null,"created_at"?: string,"description"?: string,"id"?: string,"installments"?: number | null,"model3d_url"?: string | null,"name": string,"price": number,"promo_id"?: string | null,"slug": string,"sold_out"?: boolean,"updated_at"?: string,"variant"?: string
                  }
                  Update: {
                    "active"?: boolean,"added_at"?: string,"category_id"?: string,"compare_at"?: number | null,"created_at"?: string,"description"?: string,"id"?: string,"installments"?: number | null,"model3d_url"?: string | null,"name"?: string,"price"?: number,"promo_id"?: string | null,"slug"?: string,"sold_out"?: boolean,"updated_at"?: string,"variant"?: string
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
                    "active": boolean,"created_at": string,"email": string,"id": string,"name": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"email": string,"id": string,"name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"promos": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"image_position": string | null,"image_url": string | null,"kicker": string | null,"position": number,"qty": number,"slug": string,"title": string,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image_position"?: string | null,"image_url"?: string | null,"kicker"?: string | null,"position"?: number,"qty": number,"slug": string,"title": string,"total": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image_position"?: string | null,"image_url"?: string | null,"kicker"?: string | null,"position"?: number,"qty"?: number,"slug"?: string,"title"?: string,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "featured_set_id": string | null,"free_shipping_from": number,"id": boolean,"instagram_handle": string,"instagram_url": string,"max_installments": number,"new_days": number,"transfer_discount": number,"updated_at": string,"video_drop_id": string | null,"whatsapp_display": string,"whatsapp_number": string
                  }
                  ComputedFields: never
                  Insert: {
                    "featured_set_id"?: string | null,"free_shipping_from"?: number,"id"?: boolean,"instagram_handle"?: string,"instagram_url"?: string,"max_installments"?: number,"new_days"?: number,"transfer_discount"?: number,"updated_at"?: string,"video_drop_id"?: string | null,"whatsapp_display"?: string,"whatsapp_number"?: string
                  }
                  Update: {
                    "featured_set_id"?: string | null,"free_shipping_from"?: number,"id"?: boolean,"instagram_handle"?: string,"instagram_url"?: string,"max_installments"?: number,"new_days"?: number,"transfer_discount"?: number,"updated_at"?: string,"video_drop_id"?: string | null,"whatsapp_display"?: string,"whatsapp_number"?: string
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_order":
{ Args: { "p_customer": Json,"p_items": Json }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"transfer_price":
{ Args: { "p_discount": number,"p_price": number }; Returns: number
                           },
"update_order_status":
{ Args: { "p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: {
              "admin_notes": string | null,
"cancelled_at": string | null,
"code": string | null,
"confirmed_at": string | null,
"created_at": string,
"customer_email": string | null,
"customer_name": string,
"customer_notes": string | null,
"customer_phone": string,
"delivered_at": string | null,
"free_shipping": boolean,
"id": string,
"number": number,
"payment_method": Database["public"]['Enums']["payment_method"],
"shipped_at": string | null,
"shipping_address": string | null,
"shipping_cost": number | null,
"shipping_method": Database["public"]['Enums']["shipping_method"],
"status": Database["public"]['Enums']["order_status"],
"stock_applied": boolean,
"subtotal_list": number,
"subtotal_transfer": number,
"total": number,
"transfer_discount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "orders"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "media_kind": "image"|"video","order_status": "pending"|"confirmed"|"shipped"|"delivered"|"cancelled","payment_method": "transfer"|"cash"|"mercadopago"|"card","shipping_method": "correo_argentino"|"via_cargo"|"pickup","user_role": "user"|"admin"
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
            "media_kind": ["image", "video"],"order_status": ["pending", "confirmed", "shipped", "delivered", "cancelled"],"payment_method": ["transfer", "cash", "mercadopago", "card"],"shipping_method": ["correo_argentino", "via_cargo", "pickup"],"user_role": ["user", "admin"]
          }
        }
} as const
