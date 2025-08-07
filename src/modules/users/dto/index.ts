// src/modules/users/dto/index.ts
// This file serves as a barrel export for DTOs specific to the 'users' module.
export * from './create-user.dto';
export * from './update-user.dto';
export * from './update-password.dto'; // Now exports from its own file
// DTOs from other modules (like auth) should be imported directly from their source.
