// controllers/permissionController.js
const { validationResult } = require("express-validator");

const { Role, RolePermission } = require("../models");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

const permissionController = {
  // Get all permissions for a role
  getRolePermissions: asyncHandler(async (req, res) => {
    const { roleId } = req.params;

    const role = await Role.findByPk(roleId, {
      include: [
        {
          model: RolePermission,
          as: "permissions",
        },
      ],
    });

    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    return ApiResponse.success(res, {
      success: true,
      data: {
        role: {
          id: role.id,
          name: role.name,
          type: role.type,
        },
        permissions: role.permissions,
      },
      message: "Role permissions retrieved successfully",
    });
  }),

  // Add permission to role
  addPermissionToRole: asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ApiError(400, "Validation failed", {
        validationErrors: errors.array(),
      });
    }

    const { roleId } = req.params;
    const { resource, action } = req.body;

    const role = await Role.findByPk(roleId);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    // Check if permission already exists
    const existingPermission = await RolePermission.findOne({
      where: {
        roleId: roleId,
        resource,
        action,
      },
    });

    if (existingPermission) {
      throw new ApiError(400, "Permission already exists for this role");
    }

    const permission = await RolePermission.create({
      roleId: roleId,
      resource,
      action,
    });

    res.status(201).json(
      new ApiResponse(201, permission, "Permission added successfully")
    );
  }),

  // Remove permission from role
  removePermissionFromRole: asyncHandler(async (req, res) => {
    const { roleId, permissionId } = req.params;

    const permission = await RolePermission.findOne({
      where: {
        id: permissionId,
        roleId: roleId,
      },
    });

    if (!permission) {
      throw new ApiError(404, "Permission not found for this role");
    }

    await permission.destroy();

    res.status(200).json(
      new ApiResponse(200, null, "Permission removed successfully")
    );
  }),

  // Bulk update role permissions
  updateRolePermissions: asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ApiError(400, "Validation failed", {
        validationErrors: errors.array(),
      });
    }

    const { roleId } = req.params;
    const { permissions } = req.body; // Array of {resource, action}

    const role = await Role.findByPk(roleId);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    // Remove all existing permissions for this role
    await RolePermission.destroy({
      where: { roleId: roleId },
    });

    // Add new permissions
    if (permissions && Array.isArray(permissions)) {
      const permissionPromises = permissions.map(permission =>
        RolePermission.create({
          roleId: roleId,
          resource: permission.resource,
          action: permission.action,
        })
      );
      await Promise.all(permissionPromises);
    }

    // Fetch updated role with permissions
    const updatedRole = await Role.findByPk(roleId, {
      include: [
        {
          model: RolePermission,
          as: "permissions",
        },
      ],
    });

    // Format response to match Swagger specification
    const responseData = {
      id: updatedRole.id,
      name: updatedRole.name,
      type: updatedRole.type,
      description: updatedRole.description,
      is_active: updatedRole.is_active,
      created_at: updatedRole.created_at,
      updated_at: updatedRole.updated_at,
      permissions: updatedRole.permissions.map(permission => ({
        id: permission.id,
        resource: permission.resource,
        action: permission.action,
        roleId: permission.roleId,
        created_at: permission.created_at,
      })),
    };

    res.status(200).json(
      new ApiResponse(200, responseData, "Role permissions updated successfully")
    );
  }),

  // Get available resources and actions
  getAvailablePermissions: asyncHandler(async (req, res) => {
    const resources = [
      "users",
      "kyc_verifications",
      "roles",
      "permissions",
      "system_settings",
      "reports",
      "audit_logs",
    ];

    const actions = [
      "create",
      "read",
      "update",
      "delete",
      "approve",
      "reject",
      "export",
    ];

    const permissionMatrix = resources.map(resource => ({
      resource,
      availableActions: actions,
    }));

    res.status(200).json(
      new ApiResponse(200, {
        resources,
        actions,
        permissionMatrix,
      }, "Available permissions retrieved successfully")
    );
  }),

  // Check if user has specific permission
  checkUserPermission: asyncHandler(async (req, res) => {
    const { userId } = req.params;
    const { resource, action } = req.query;

    if (!resource || !action) {
      throw new ApiError(400, "Resource and action are required");
    }

    const { User } = require("../models");
    const user = await User.findByPk(userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    const hasPermission = await user.hasPermission(resource, action);

    res.status(200).json(
      new ApiResponse(200, {
        userId,
        resource,
        action,
        hasPermission,
      }, "Permission check completed")
    );
  }),

  // Create a new permission (standalone permission)
  createPermission: asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ApiError(400, "Validation failed", {
        validationErrors: errors.array(),
      });
    }

    const { name: _name, resource, action, description: _description } = req.body;

    // Check if permission already exists
    const existingPermission = await RolePermission.findOne({
      where: { resource, action },
    });

    if (existingPermission) {
      throw new ApiError(400, "Permission with this resource and action already exists");
    }

    // Create the permission
    const permission = await RolePermission.create({
      resource,
      action,
      // Note: roleId will be null for standalone permissions
      // They can be assigned to roles later
    });

    res.status(201).json(
      new ApiResponse(201, {
        id: permission.id,
        resource: permission.resource,
        action: permission.action,
        roleId: permission.roleId,
        created_at: permission.created_at,
      }, "Permission created successfully")
    );
  }),
};

module.exports = permissionController;