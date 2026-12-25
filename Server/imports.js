// Centralized imports for the entire application
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

export { mongoose, Schema, model } from 'mongoose';
export { bcrypt };
export { jwt };
export { dotenv };
