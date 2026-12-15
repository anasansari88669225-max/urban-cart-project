-- =============================================================================
-- Urban Cart - Migration 0003: Row Level Security
-- -----------------------------------------------------------------------------
-- The Express backend connects with the privileged Postgres role and enforces
-- ownership in application code, but RLS is enabled on every table as
-- defence-in-depth: anything reachable through the public anon/authenticated
-- keys can only touch public catalog data or the caller's OWN private rows.
--
-- is_admin() (0002) gates all administrative access. Customers can never
-- self-assign admin rights: the profiles trigger guard_is_admin_change blocks
-- that change for non-admin callers.
-- =============================================================================

-- --------------------------- profiles ---------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());
-- No INSERT/DELETE policies: rows are created by the handle_new_user trigger
-- and removed with the auth user. is_admin changes are guarded by trigger.

-- --------------------------- categories --------------------------------------
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY categories_admin_write ON public.categories
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- products ----------------------------------------
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY products_public_read ON public.products
  FOR SELECT TO anon, authenticated USING (is_active);

CREATE POLICY products_admin_write ON public.products
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- product_images ---------------------------------
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY product_images_public_read ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = public.product_images.product_id AND p.is_active
  ));

CREATE POLICY product_images_admin_write ON public.product_images
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- inventory ---------------------------------------
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY inventory_public_read ON public.inventory
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = public.inventory.product_id AND p.is_active
  ));

CREATE POLICY inventory_admin_write ON public.inventory
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- carts -------------------------------------------
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;

CREATE POLICY carts_owner_all ON public.carts
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY cart_items_owner_all ON public.cart_items
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.carts c
    WHERE c.id = public.cart_items.cart_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.carts c
    WHERE c.id = public.cart_items.cart_id AND c.user_id = auth.uid()
  ));

-- --------------------------- wishlists ---------------------------------------
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;

CREATE POLICY wishlists_owner_all ON public.wishlists
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY wishlist_items_owner_all ON public.wishlist_items
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.wishlists w
    WHERE w.id = public.wishlist_items.wishlist_id AND w.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.wishlists w
    WHERE w.id = public.wishlist_items.wishlist_id AND w.user_id = auth.uid()
  ));

-- --------------------------- addresses ---------------------------------------
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

CREATE POLICY addresses_owner_all ON public.addresses
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- --------------------------- orders ------------------------------------------
-- Orders are created and updated exclusively by the backend (which validates
-- stock and totals server-side). Customers can READ their own orders.
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY orders_select_own_or_admin ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY orders_admin_write ON public.orders
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY order_items_select_own_or_admin ON public.order_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = public.order_items.order_id
      AND (o.user_id = auth.uid() OR public.is_admin())
  ));

-- --------------------------- reviews -----------------------------------------
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY reviews_public_read ON public.reviews
  FOR SELECT TO anon, authenticated USING (is_approved);

CREATE POLICY reviews_insert_own ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY reviews_update_own ON public.reviews
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY reviews_delete_own ON public.reviews
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY reviews_admin_all ON public.reviews
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- newsletter_subscribers --------------------------
-- Backend-only writes; admins may read the list.
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY newsletter_admin_read ON public.newsletter_subscribers
  FOR SELECT TO authenticated USING (public.is_admin());

-- --------------------------- contact_messages --------------------------------
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY contact_messages_admin_read ON public.contact_messages
  FOR SELECT TO authenticated USING (public.is_admin());

CREATE POLICY contact_messages_admin_write ON public.contact_messages
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------- ai_conversations --------------------------------
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_conversations_owner_all ON public.ai_conversations
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY ai_conversations_admin_read ON public.ai_conversations
  FOR SELECT TO authenticated USING (public.is_admin());

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_messages_owner_all ON public.ai_messages
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.ai_conversations c
    WHERE c.id = public.ai_messages.conversation_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.ai_conversations c
    WHERE c.id = public.ai_messages.conversation_id AND c.user_id = auth.uid()
  ));

CREATE POLICY ai_messages_admin_read ON public.ai_messages
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.ai_conversations c
    WHERE c.id = public.ai_messages.conversation_id AND public.is_admin()
  ));
