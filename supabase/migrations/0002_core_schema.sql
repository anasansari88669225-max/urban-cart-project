-- =============================================================================
-- Urban Cart - Migration 0002: Core schema
-- Tables, constraints, indexes, triggers and helper functions.
-- Designed for Supabase PostgreSQL (also runs on plain PostgreSQL - see 0001).
-- =============================================================================

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.order_status AS ENUM (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'
);

CREATE TYPE public.payment_method_t AS ENUM ('cod');

-- ----------------------------------------------------------------------------
-- Generic updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- profiles - one row per Supabase auth user
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email       text NOT NULL,
  full_name   text,
  phone       text,
  avatar_url  text,
  is_admin    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- categories
-- ----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  description text,
  image_url   text,
  position    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- products
-- base_price is the list price; the customer pays
-- effective_price = base_price * (100 - discount_percentage) / 100.
-- ----------------------------------------------------------------------------
CREATE TABLE public.products (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id        uuid NOT NULL REFERENCES public.categories (id) ON DELETE RESTRICT,
  name               text NOT NULL,
  slug               text NOT NULL UNIQUE,
  brand              text NOT NULL,
  description        text NOT NULL DEFAULT '',
  base_price         numeric(10, 2) NOT NULL CHECK (base_price > 0),
  discount_percentage numeric(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percentage >= 0 AND discount_percentage <= 95),
  effective_price    numeric(10, 2) GENERATED ALWAYS AS
                       (round(base_price * (100 - discount_percentage) / 100.0, 2)) STORED,
  is_active          boolean NOT NULL DEFAULT true,
  is_featured        boolean NOT NULL DEFAULT false,
  is_trending        boolean NOT NULL DEFAULT false,
  is_best_seller     boolean NOT NULL DEFAULT false,
  is_new_arrival     boolean NOT NULL DEFAULT false,
  rating             numeric(3, 2) NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  review_count       integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  sales_count        integer NOT NULL DEFAULT 0 CHECK (sales_count >= 0),
  specs              jsonb NOT NULL DEFAULT '{}'::jsonb,
  tags               text[] NOT NULL DEFAULT '{}',
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX products_category_idx        ON public.products (category_id);
CREATE INDEX products_active_idx          ON public.products (is_active);
CREATE INDEX products_brand_idx           ON public.products (brand);
CREATE INDEX products_effective_price_idx ON public.products (effective_price);
CREATE INDEX products_rating_idx          ON public.products (rating);
CREATE INDEX products_sales_idx           ON public.products (sales_count);
CREATE INDEX products_created_idx         ON public.products (created_at);
CREATE INDEX products_tags_idx            ON public.products USING gin (tags);
CREATE INDEX products_specs_idx           ON public.products USING gin (specs);

-- Trigram index is optional (created only when pg_trgm is available).
DO $$
BEGIN
  CREATE INDEX IF NOT EXISTS products_name_trgm_idx
    ON public.products USING gin (name gin_trgm_ops);
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Trigram index skipped: %', SQLERRM;
END
$$;

-- ----------------------------------------------------------------------------
-- product_images - gallery per product (position 0 is the primary image)
-- ----------------------------------------------------------------------------
CREATE TABLE public.product_images (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  url         text NOT NULL,
  alt_text    text NOT NULL DEFAULT '',
  position    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX product_images_product_idx ON public.product_images (product_id, position);

-- ----------------------------------------------------------------------------
-- inventory - one row per product
-- ----------------------------------------------------------------------------
CREATE TABLE public.inventory (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id          uuid NOT NULL UNIQUE REFERENCES public.products (id) ON DELETE CASCADE,
  stock_quantity      integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER inventory_set_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- carts / cart_items - server-side cart for signed-in customers
-- ----------------------------------------------------------------------------
CREATE TABLE public.carts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER carts_set_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    uuid NOT NULL REFERENCES public.carts (id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  quantity   integer NOT NULL CHECK (quantity > 0 AND quantity <= 99),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, product_id)
);

CREATE INDEX cart_items_cart_idx ON public.cart_items (cart_id);

-- ----------------------------------------------------------------------------
-- wishlists / wishlist_items
-- ----------------------------------------------------------------------------
CREATE TABLE public.wishlists (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.wishlist_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id  uuid NOT NULL REFERENCES public.wishlists (id) ON DELETE CASCADE,
  product_id   uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wishlist_id, product_id)
);

CREATE INDEX wishlist_items_wishlist_idx ON public.wishlist_items (wishlist_id);

-- ----------------------------------------------------------------------------
-- addresses - saved shipping addresses
-- ----------------------------------------------------------------------------
CREATE TABLE public.addresses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  label          text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone          text NOT NULL,
  line1          text NOT NULL,
  line2          text,
  city           text NOT NULL,
  state          text NOT NULL,
  postal_code    text NOT NULL,
  country        text NOT NULL DEFAULT 'United States',
  is_default     boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX addresses_user_idx ON public.addresses (user_id);

CREATE TRIGGER addresses_set_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- orders - one per checkout; totals are computed server-side
-- ----------------------------------------------------------------------------
CREATE TABLE public.orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number   text NOT NULL UNIQUE,
  user_id        uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  status         public.order_status NOT NULL DEFAULT 'confirmed',
  payment_method public.payment_method_t NOT NULL DEFAULT 'cod',
  subtotal       numeric(10, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_fee   numeric(10, 2) NOT NULL CHECK (shipping_fee >= 0),
  total          numeric(10, 2) NOT NULL CHECK (total >= 0),
  contact_name   text NOT NULL,
  contact_email  text NOT NULL,
  contact_phone  text NOT NULL,
  ship_line1     text NOT NULL,
  ship_line2     text,
  ship_city      text NOT NULL,
  ship_state     text NOT NULL,
  ship_postal_code text NOT NULL,
  ship_country   text NOT NULL DEFAULT 'United States',
  notes          text,
  placed_at      timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_user_idx ON public.orders (user_id);
CREATE INDEX orders_placed_idx ON public.orders (placed_at);

CREATE TRIGGER orders_set_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- order_items - snapshot of what was actually purchased
-- ----------------------------------------------------------------------------
CREATE TABLE public.order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  product_id   uuid REFERENCES public.products (id) ON DELETE SET NULL,
  product_name text NOT NULL,
  product_slug text NOT NULL,
  unit_price   numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
  quantity     integer NOT NULL CHECK (quantity > 0),
  line_total   numeric(10, 2) NOT NULL CHECK (line_total >= 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX order_items_order_idx ON public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- reviews - one per user per product (seeded community reviews have NULL user_id)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reviews (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id        uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  user_id           uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  author_name      text NOT NULL,
  rating            integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title             text NOT NULL DEFAULT '',
  body              text NOT NULL DEFAULT '',
  verified_purchase boolean NOT NULL DEFAULT false,
  is_approved       boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reviews_product_idx ON public.reviews (product_id);
CREATE UNIQUE INDEX reviews_product_user_idx
  ON public.reviews (product_id, user_id)
  WHERE user_id IS NOT NULL;

-- Keep products.rating / review_count in sync with approved reviews.
CREATE OR REPLACE FUNCTION public.refresh_product_rating()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_product uuid := COALESCE(NEW.product_id, OLD.product_id);
BEGIN
  UPDATE public.products p
  SET rating = COALESCE((
        SELECT round(avg(r.rating)::numeric, 2)
        FROM public.reviews r
        WHERE r.product_id = v_product AND r.is_approved
      ), 0),
      review_count = (
        SELECT count(*)
        FROM public.reviews r
        WHERE r.product_id = v_product AND r.is_approved
      )
  WHERE p.id = v_product;
  RETURN NULL;
END;
$$;

CREATE TRIGGER reviews_refresh_product_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_product_rating();

-- ----------------------------------------------------------------------------
-- newsletter_subscribers
-- ----------------------------------------------------------------------------
CREATE TABLE public.newsletter_subscribers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL UNIQUE,
  subscribed_at   timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- contact_messages
-- ----------------------------------------------------------------------------
CREATE TABLE public.contact_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text NOT NULL,
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- ai_conversations / ai_messages - the AI shopping assistant history
-- ----------------------------------------------------------------------------
CREATE TABLE public.ai_conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  session_id text,
  title      text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_conversations_identity CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE INDEX ai_conversations_user_idx ON public.ai_conversations (user_id);
CREATE INDEX ai_conversations_session_idx ON public.ai_conversations (session_id);

CREATE TRIGGER ai_conversations_set_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.ai_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations (id) ON DELETE CASCADE,
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  content         text NOT NULL,
  product_ids     uuid[] NOT NULL DEFAULT '{}',
  steps           jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ai_messages_conversation_idx ON public.ai_messages (conversation_id);

-- ----------------------------------------------------------------------------
-- Auth wiring: create a profile row whenever a user signs up
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Helper: is the current caller an administrator?
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_admin
  );
$$;

-- ----------------------------------------------------------------------------
-- Guard: only administrators (or a privileged connection) may change is_admin.
-- Prevents customers from escalating themselves through any client path.
-- SECURITY INVOKER is essential here: inside a SECURITY DEFINER function
-- current_user would always be the owner, defeating the check.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_is_admin_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin
     AND NOT (public.is_admin()
              OR current_user IN ('postgres', 'supabase_admin')
              OR pg_has_role(current_user, 'service_role', 'member')) THEN
    RAISE EXCEPTION 'is_admin may only be changed by an administrator';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_guard_is_admin
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_is_admin_change();
