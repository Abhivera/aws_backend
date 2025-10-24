// controllers/roleController.js
const { validationResult } = require("express-validator");

const { Role, RolePermission, User } = require("../models");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

const roleController = {
  // Get all roles
  getAllRoles: asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, search, is_active } = req.query;
    const offset = (page - 1) * limit;

    // Build where clause
    const whereClause = {};
    if (is_active !== undefined) {
      whereClause.is_active = is_active === 'true';
    }

    // Build search clause
    const searchClause = search
      ? {
          [require("sequelize").Op.or]: [
            { name: { [require("sequelize").Op.iLike]: `%${search}%` } },
            { description: { [require("sequelize").Op.iLike]: `%${search}%` } },
          ],
        }
      : {};

    const { count, rows: roles } = await Role.findAndCountAll({
      where: { 
        ...whereClause, 
        ...searchClause
      },
      include: [
        {
          model: RolePermission,
          as: "permissions",
        },
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [["created_at", "ASC"]],
    });

    const pagination = {
      currentPage: parseInt(page),
      totalPages: Math.ceil(count / limit),
      totalRoles: count,
      rolesPerPage: parseInt(limit),
      hasNext: offset + roles.length < count,
      hasPrev: page > 1,
    };

    res.status(200).json(
      new ApiResponse(200, {
        roles,
        pagination,
      }, "Roles retrieved successfully")
    );
  }),

  // Get role by ID
  getRoleById: asyncHandler(async (req, res) => {
    const { id } = req.params;

    const role = await Role.findByPk(id, {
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

    res.status(200).json(
      new ApiResponse(200, role, "Role retrieved successfully")
    );
  }),

  // Create new role
  createRole: asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ApiError(400, "Validation failed", {
        validationErrors: errors.array(),
      });
    }

    const { name, type, description, permissions } = req.body;

    // Check if role name already exists
    const existingRole = await Role.findOne({ where: { name } });
    if (existingRole) {
      throw new ApiError(400, "Role with this name already exists");
    }

    // Create role
    const role = await Role.create({
      name,
      type,
      description,
      is_active: true,
    });

    // Add permissions if provided
    if (permissions && Array.isArray(permissions)) {
      const permissionPromises = permissions.map(permission =>
        RolePermission.create({
          roleId: role.id,
          resource: permission.resource,
          action: permission.action,
        })
      );
      await Promise.all(permissionPromises);
    }

    // Fetch the created role with permissions
    const createdRole = await Role.findByPk(role.id, {
      include: [
        {
          model: RolePermission,
          as: "permissions",
        },
      ],
    });

    res.status(201).json(
      new ApiResponse(201, createdRole, "Role created successfully")
    );
  }),

  // Update role
  updateRole: asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new ApiError(400, "Validation failed", {
        validationErrors: errors.array(),
      });
    }

    const { id } = req.params;
    const { name, type, description, is_active } = req.body;

    const role = await Role.findByPk(id);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    // Check if new name conflicts with existing role
    if (name && name !== role.name) {
      const existingRole = await Role.findOne({
        where: { name },
        paranoid: false,
      });
      if (existingRole) {
        throw new ApiError(400, "Role with this name already exists");
      }
    }

    // Update role
    await role.update({
      name: name || role.name,
      type: type || role.type,
      description: description !== undefined ? description : role.description,
      is_active: is_active !== undefined ? is_active : role.is_active,
    });

    // Fetch updated role with permissions
    const updatedRole = await Role.findByPk(id, {
      include: [
        {
          model: RolePermission,
          as: "permissions",
        },
      ],
    });

    res.status(200).json(
      new ApiResponse(200, updatedRole, "Role updated successfully")
    );
  }),

  // Delete role
  deleteRole: asyncHandler(async (req, res) => {
    const { id } = req.params;

    const role = await Role.findByPk(id);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    // Check if role is being used by users
    const usersWithRole = await User.count({ where: { role_id: id } });
    if (usersWithRole > 0) {
      throw new ApiError(400, `Cannot delete role. ${usersWithRole} users are assigned to this role`);
    }

    await role.destroy();

    res.status(200).json(
      new ApiResponse(200, null, "Role deleted successfully")
    );
  }),

  // Assign role to user
  assignRoleToUser: asyncHandler(async (req, res) => {
    const { userId, roleId } = req.body;

    const user = await User.findByPk(userId);
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    const role = await Role.findByPk(roleId);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    if (!role.is_active) {
      throw new ApiError(400, "Cannot assign inactive role");
    }

    await user.assignRole(roleId);

    const updatedUser = await User.findByPk(userId, {
      include: [
        {
          model: Role,
          as: "role",
        },
      ],
    });

    res.status(200).json(
      new ApiResponse(200, updatedUser, "Role assigned successfully")
    );
  }),

  // Get users by role
  getUsersByRole: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const role = await Role.findByPk(id);
    if (!role) {
      throw new ApiError(404, "Role not found");
    }

    const offset = (page - 1) * limit;
    const { count, rows: users } = await User.findAndCountAll({
      where: { role_id: id },
      include: [
        {
          model: Role,
          as: "role",
        },
      ],
      limit: parseInt(limit),
      offset: offset,
      order: [["created_at", "DESC"]],
    });

    res.status(200).json(
      new ApiResponse(200, {
        users,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(count / limit),
          totalUsers: count,
          hasNext: offset + users.length < count,
          hasPrev: page > 1,
        },
      }, "Users retrieved successfully")
    );
  }),
};

module.exports = roleController;
