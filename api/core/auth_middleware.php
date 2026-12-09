<?php
// auth_middleware.php - Unified Authentication and RBAC Middleware for Dhurandhar Setu / SAR CRM
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/jwt.php';

/**
 * Validates the current JWT Bearer token and returns the authenticated user object.
 * Halts execution with 401/403 JSON response if token is missing, invalid, or tenant suspended.
 *
 * @param array $options Optional configuration:
 *                       - 'allow_unauthenticated' (bool): If true, returns null instead of exiting on missing token
 * @return array|null Returns user record with [id, user_id, first_name, last_name, full_name, email, role, tenant_id]
 */
function requireAuth($options = []) {
    global $pdo;

    $allowUnauthenticated = !empty($options['allow_unauthenticated']);
    $token = getBearerToken();

    if (!$token) {
        if ($allowUnauthenticated) {
            return null;
        }
        http_response_code(401);
        echo json_encode([
            "success" => false,
            "error" => "Unauthorized: Authentication token required"
        ]);
        exit();
    }

    $decoded = jwt_decode($token);
    if (!$decoded || !isset($decoded['user_id'])) {
        if ($allowUnauthenticated) {
            return null;
        }
        http_response_code(401);
        echo json_encode([
            "success" => false,
            "error" => "Unauthorized: Invalid or expired token"
        ]);
        exit();
    }

    try {
        $stmt = $pdo->prepare("
            SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.tenant_id,
                   t.name as tenant_name, t.currency_name, t.currency_symbol, t.is_deleted as tenant_deleted
            FROM users u
            LEFT JOIN tenants t ON u.tenant_id = t.id
            WHERE u.id = ?
            LIMIT 1
        ");
        $stmt->execute([$decoded['user_id']]);
        $user = $stmt->fetch();

        if (!$user) {
            if ($allowUnauthenticated) {
                return null;
            }
            http_response_code(401);
            echo json_encode([
                "success" => false,
                "error" => "Unauthorized: User account does not exist"
            ]);
            exit();
        }

        // Check if tenant is suspended (unless user is global Superadmin)
        if ($user['role'] !== 'Superadmin' && isset($user['tenant_deleted']) && intval($user['tenant_deleted']) === 1) {
            http_response_code(403);
            echo json_encode([
                "success" => false,
                "error" => "Forbidden: This organization workspace has been suspended. Please contact system administrator."
            ]);
            exit();
        }

        $user['user_id'] = intval($user['id']);
        $user['tenant_id'] = intval($user['tenant_id']);
        $user['full_name'] = trim(($user['first_name'] ?? '') . ' ' . ($user['last_name'] ?? ''));

        return $user;
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "error" => "Database error during authentication: " . $e->getMessage()
        ]);
        exit();
    }
}

/**
 * Enforces role-based permissions.
 *
 * @param array $allowedRoles Array of allowed role names (e.g. ['Superadmin', 'Admin', 'Manager'])
 * @param array|null $user The authenticated user object (if null, calls requireAuth())
 * @return array Returns the user object if authorized
 */
function requireRole($allowedRoles, $user = null) {
    if ($user === null) {
        $user = requireAuth();
    }

    $userRole = $user['role'] ?? '';

    // Superadmin always has permission across all roles
    if ($userRole === 'Superadmin') {
        return $user;
    }

    // Check if user's role is in the allowed list (case-insensitive)
    $normalizedAllowed = array_map('strtolower', $allowedRoles);
    if (!in_array(strtolower($userRole), $normalizedAllowed)) {
        http_response_code(403);
        echo json_encode([
            "success" => false,
            "error" => "Access denied: Role '{$userRole}' does not have sufficient permissions for this operation."
        ]);
        exit();
    }

    return $user;
}

/**
 * Non-blocking helper to get the currently authenticated user without exiting on missing token.
 */
function getAuthUser() {
    return requireAuth(['allow_unauthenticated' => true]);
}

