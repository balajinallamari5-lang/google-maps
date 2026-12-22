# Database Design

The application persists data in **Cloud SQL for PostgreSQL** across 9 normalized relational tables using UUID primary keys, cascading foreign keys, unique constraints, and timezone-aware timestamps.

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| user_preferences : has
    users ||--o{ trips : owns
    users ||--o{ favorite_places : bookmarks
    users ||--o{ chat_conversations : starts
    users ||--o{ saved_travel_plans : saves
    trips ||--o{ itinerary_days : contains
    itinerary_days ||--o{ itinerary_places : schedules
    chat_conversations ||--o{ chat_messages : logs

    users {
        uuid id PK
        string email UK
        string uid UK
        string full_name
        string avatar_url
        string role
        timestamptz created_at
    }
    user_preferences {
        uuid id PK
        uuid user_id FK
        string default_currency
        string travel_style
        string preferred_transport
        string accommodation_style
        jsonb interests
    }
    trips {
        uuid id PK
        uuid user_id FK
        string title
        string origin
        string destination
        int duration_days
        int travelers
        int budget
        string currency
        string status
        boolean is_demo
        jsonb budget_breakdown
        jsonb route_summary
        jsonb travel_tips
    }
    itinerary_days {
        uuid id PK
        uuid trip_id FK
        int day_number
        string title
        text summary
        int estimated_cost
    }
    itinerary_places {
        uuid id PK
        uuid day_id FK
        string name
        string category
        string address
        int visit_order
        int duration_minutes
        int estimated_cost
        float latitude
        float longitude
        string google_place_id
        string verification_status
    }
    favorite_places {
        uuid id PK
        uuid user_id FK
        string place_key
        string name
        string category
        string address
        string verification_status
    }
    chat_conversations {
        uuid id PK
        uuid user_id FK
        string title
        jsonb extracted_requirements
    }
    chat_messages {
        uuid id PK
        uuid conversation_id FK
        string role
        text content
        jsonb places
    }
    saved_travel_plans {
        uuid id PK
        uuid user_id FK
        string title
        string origin
        string destination
        jsonb plan_data
        jsonb budget_summary
    }
```
