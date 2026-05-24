/**
 * @swagger
 * tags:
 *   - name: Auth
 *     description: Authentication APIs
 *   - name: Stores
 *     description: Store management APIs
 *   - name: Warehouses
 *     description: Warehouse management APIs
 *   - name: Categories
 *     description: Category management APIs
 *   - name: Sub Categories
 *     description: Sub category management APIs
 *   - name: Brands
 *     description: Brand management APIs
 *   - name: Units
 *     description: Unit management APIs
 *   - name: Warranties
 *     description: Warranty management APIs
 *   - name: Products
 *     description: Product management APIs
 *   - name: Customers
 *     description: Customer management APIs
 *   - name: Suppliers
 *     description: Supplier management APIs
 */

/**
 * @swagger
 * /health:
 *   get:
 *     summary: API health check
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: API health check passed
 */

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@zensoftlab.com
 *               password:
 *                 type: string
 *                 example: Admin@12345
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */

/**
 * @swagger
 * /protected-test:
 *   get:
 *     summary: Test protected route
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Protected route working
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /permission-test:
 *   get:
 *     summary: Test permission route
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Permission route working
 *       403:
 *         description: Forbidden
 */

/**
 * @swagger
 * /stores:
 *   get:
 *     summary: Get all stores
 *     tags: [Stores]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 10
 *     responses:
 *       200:
 *         description: Stores fetched successfully
 *   post:
 *     summary: Create store
 *     tags: [Stores]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 example: Electro Mart
 *               userName:
 *                 type: string
 *                 example: johnsmith
 *               email:
 *                 type: string
 *                 example: electromart@example.com
 *               phone:
 *                 type: string
 *                 example: "+12498345785"
 *               address:
 *                 type: string
 *                 example: Main Road, Dhaka
 *               status:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Store created successfully
 */

/**
 * @swagger
 * /stores/{id}:
 *   get:
 *     summary: Get store by ID
 *     tags: [Stores]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Store fetched successfully
 *   put:
 *     summary: Update store
 *     tags: [Stores]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               userName:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               address:
 *                 type: string
 *               status:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Store updated successfully
 *   delete:
 *     summary: Delete store
 *     tags: [Stores]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Store deleted successfully
 */

/**
 * @swagger
 * /warehouses:
 *   get:
 *     summary: Get all warehouses
 *     tags: [Warehouses]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Warehouses fetched successfully
 *   post:
 *     summary: Create warehouse
 *     tags: [Warehouses]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Warehouse created successfully
 */

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: Get all categories
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Categories fetched successfully
 *   post:
 *     summary: Create category
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Category created successfully
 */

/**
 * @swagger
 * /sub-categories:
 *   get:
 *     summary: Get all sub categories
 *     tags: [Sub Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sub categories fetched successfully
 *   post:
 *     summary: Create sub category
 *     tags: [Sub Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Sub category created successfully
 */

/**
 * @swagger
 * /brands:
 *   get:
 *     summary: Get all brands
 *     tags: [Brands]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Brands fetched successfully
 *   post:
 *     summary: Create brand
 *     tags: [Brands]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Brand created successfully
 */

/**
 * @swagger
 * /units:
 *   get:
 *     summary: Get all units
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Units fetched successfully
 *   post:
 *     summary: Create unit
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Unit created successfully
 */

/**
 * @swagger
 * /warranties:
 *   get:
 *     summary: Get all warranties
 *     tags: [Warranties]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Warranties fetched successfully
 *   post:
 *     summary: Create warranty
 *     tags: [Warranties]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Warranty created successfully
 */

/**
 * @swagger
 * /products:
 *   get:
 *     summary: Get all products
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Products fetched successfully
 *   post:
 *     summary: Create product
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Product created successfully
 */

/**
 * @swagger
 * /customers:
 *   get:
 *     summary: Get all customers
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Customers fetched successfully
 *   post:
 *     summary: Create customer
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Customer created successfully
 */

/**
 * @swagger
 * /suppliers:
 *   get:
 *     summary: Get all suppliers
 *     tags: [Suppliers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Suppliers fetched successfully
 *   post:
 *     summary: Create supplier
 *     tags: [Suppliers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Supplier created successfully
 */