export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointment_notifications: {
        Row: {
          appointment_id: string
          created_at: string
          id: string
          message: string
          read_at: string | null
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          recipient_id: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_notifications_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_date: string
          client_id: string
          created_at: string
          id: string
          is_home_visit: boolean | null
          pet_id: string
          service_id: string
          status: string | null
          symptoms_notes: string | null
          veterinarian_id: string | null
          veterinarian_name: string | null
          visit_address: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          client_id: string
          created_at?: string
          id?: string
          is_home_visit?: boolean | null
          pet_id: string
          service_id: string
          status?: string | null
          symptoms_notes?: string | null
          veterinarian_id?: string | null
          veterinarian_name?: string | null
          visit_address?: string | null
        }
        Update: {
          appointment_date?: string
          client_id?: string
          created_at?: string
          id?: string
          is_home_visit?: boolean | null
          pet_id?: string
          service_id?: string
          status?: string | null
          symptoms_notes?: string | null
          veterinarian_id?: string | null
          veterinarian_name?: string | null
          visit_address?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_veterinarian_id_fkey"
            columns: ["veterinarian_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_day_exceptions: {
        Row: {
          created_at: string
          created_by: string
          day: string
          kind: string
          name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          day: string
          kind: string
          name?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          day?: string
          kind?: string
          name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clinic_day_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_records: {
        Row: {
          appointment_id: string | null
          created_at: string
          date_administered: string
          description: string | null
          file_url: string | null
          id: string
          next_due_date: string | null
          pet_id: string
          record_type: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          date_administered: string
          description?: string | null
          file_url?: string | null
          id?: string
          next_due_date?: string | null
          pet_id: string
          record_type?: string | null
          title: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          date_administered?: string
          description?: string | null
          file_url?: string | null
          id?: string
          next_due_date?: string | null
          pet_id?: string
          record_type?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_status_history: {
        Row: {
          change_type: string
          changed_by: string
          created_at: string
          id: string
          new_status: string
          notes: string | null
          pet_id: string
          previous_status: string
        }
        ComputedFields: never
        Insert: {
          change_type: string
          changed_by: string
          created_at?: string
          id?: string
          new_status: string
          notes?: string | null
          pet_id: string
          previous_status: string
        }
        Update: {
          change_type?: string
          changed_by?: string
          created_at?: string
          id?: string
          new_status?: string
          notes?: string | null
          pet_id?: string
          previous_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_status_history_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      pets: {
        Row: {
          archived_at: string | null
          birth_date: string | null
          breed: string | null
          clinical_status: string
          created_at: string
          deceased_at: string | null
          id: string
          microchip: string | null
          name: string
          notes: string | null
          owner_id: string
          patient_status: string
          photo_url: string | null
          species: string
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          birth_date?: string | null
          breed?: string | null
          clinical_status?: string
          created_at?: string
          deceased_at?: string | null
          id?: string
          microchip?: string | null
          name: string
          notes?: string | null
          owner_id: string
          patient_status?: string
          photo_url?: string | null
          species: string
          weight?: number | null
        }
        Update: {
          archived_at?: string | null
          birth_date?: string | null
          breed?: string | null
          clinical_status?: string
          created_at?: string
          deceased_at?: string | null
          id?: string
          microchip?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          patient_status?: string
          photo_url?: string | null
          species?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_access_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          requested_role: Database["public"]["Enums"]["app_role"]
          reviewed_at: string | null
          reviewed_by: string | null
          specialty: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string
          requested_role: Database["public"]["Enums"]["app_role"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          specialty?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          requested_role?: Database["public"]["Enums"]["app_role"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          specialty?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_access_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_access_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          phone?: string | null
          role?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: string | null
        }
        Relationships: []
      }
      schedule_blocks: {
        Row: {
          created_at: string
          created_by: string
          ends_at: string
          id: string
          reason: string | null
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          ends_at: string
          id?: string
          reason?: string | null
          starts_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          ends_at?: string
          id?: string
          reason?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_blocks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          description: string | null
          duration_minutes: number | null
          id: string
          name: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          duration_minutes?: number | null
          id?: string
          name: string
          price?: number | null
        }
        Update: {
          description?: string | null
          duration_minutes?: number | null
          id?: string
          name?: string
          price?: number | null
        }
        Relationships: []
      }
      staff_members: {
        Row: {
          active: boolean
          created_at: string
          specialty: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          specialty?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          specialty?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      book_appointment: {
        Args: {
          p_appointment_date: string
          p_pet_id: string
          p_service_id: string
          p_symptoms_notes?: string
          p_visit_address?: string
        }
        Returns: string
      }
      book_with_veterinarian: {
        Args: {
          p_appointment_date: string
          p_pet_id: string
          p_service_id: string
          p_symptoms_notes: string
          p_veterinarian_id: string
          p_visit_address: string
        }
        Returns: string
      }
      cancel_appointment: {
        Args: { p_appointment_id: string }
        Returns: undefined
      }
      current_app_role: { Args: Record<PropertyKey, never>; Returns: string }
      get_available_slots: {
        Args: { p_day: string; p_service_id: string }
        Returns: {
          slot_start: string
        }[]
      }
      get_closures: {
        Args: { p_from: string; p_to: string }
        Returns: {
          day: string
          kind: string
          name: string
        }[]
      }
      get_public_availability: {
        Args: { p_from: string; p_service_id: string; p_to: string }
        Returns: {
          slot_start: string
          status: string
        }[]
      }
      list_active_veterinarians: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          id: string
          specialty: string
        }[]
      }
      manage_staff_member: {
        Args: {
          p_active: boolean
          p_actor_id: string
          p_full_name: string
          p_phone: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_specialty: string
          p_user_id: string
        }
        Returns: undefined
      }
      reactivate_pet: {
        Args: { p_notes?: string; p_pet_id: string }
        Returns: undefined
      }
      review_professional_request: {
        Args: { p_actor_id: string; p_approve: boolean; p_request_id: string }
        Returns: undefined
      }
      secretary_agenda: {
        Args: { p_from: string; p_to: string }
        Returns: {
          appointment_date: string
          client_email: string
          client_name: string
          client_phone: string
          duration_minutes: number
          id: string
          is_home_visit: boolean
          pet_name: string
          service_name: string
          status: string
          visit_address: string
        }[]
      }
      secretary_update_appointment: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      set_pet_clinical_status: {
        Args: { p_notes?: string; p_pet_id: string; p_status: string }
        Returns: undefined
      }
      set_pet_patient_status: {
        Args: {
          p_deceased_at?: string
          p_notes?: string
          p_pet_id: string
          p_status: string
        }
        Returns: number
      }
      submit_professional_request: {
        Args: {
          p_message: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_specialty: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "client" | "vet" | "admin" | "secretary"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["client", "vet", "admin", "secretary"],
    },
  },
} as const
