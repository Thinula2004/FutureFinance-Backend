import express, { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();

router.post('/register', async (req: Request, res: Response) => {
  console.log(`/register running with values ${req.body}` )
  try {
    const {
      name,
      email,
      password,
      gender,
      dob,
    } = req.body;

    if (!name || !email || !password || !gender || !dob) {
      return res.status(400).json({
        message: 'All fields are required',
      });
    }

    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        message: 'Invalid name',
      });
    }

    const emailRegex =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      typeof email !== 'string' ||
      !emailRegex.test(email.trim())
    ) {
      return res.status(400).json({
        message: 'Invalid email address',
      });
    }

    if (
      typeof password !== 'string' ||
      password.length < 5
    ) {
      return res.status(400).json({
        message: 'Password must be at least 5 characters long',
      });
    }

    const validGenders = [
      'male',
      'female',
      'other',
      'prefer_not_to_say',
    ];

    if (!validGenders.includes(gender)) {
      return res.status(400).json({
        message: 'Invalid gender',
      });
    }

    const dateOfBirth = new Date(dob);

    if (isNaN(dateOfBirth.getTime())) {
      return res.status(400).json({
        message: 'Invalid date of birth',
      });
    }

    if (dateOfBirth > new Date()) {
      return res.status(400).json({
        message: 'Date of birth cannot be in the future',
      });
    }

    const existingUser = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'User already exists',
      });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      10
    );

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      gender,
      dob: dateOfBirth,
    });

    return res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        gender: user.gender,
        dob: user.dob,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });

  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  
  try {
    const { email, password } = req.body;
    console.log(`/login running with email: ${email} and password: ${password}` )

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(400).json({
        message: 'Invalid email',
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        message: 'Incorrect password',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not defined');

      return res.status(500).json({
        message: 'Something went wrong',
      });
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
      },
      process.env.JWT_SECRET
    );

    return res.status(200).json({
      message: 'Login successful',

      token,

      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        gender: user.gender,
        dob: user.dob,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });

  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Something went wrong',
    });
  }
});

router.get('/profile', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        message: 'Authorization header is missing',
      });
    }

    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Invalid authorization format',
      });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        message: 'Access token is missing',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not defined');

      return res.status(500).json({
        message: 'Something went wrong',
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    ) as {
      userId: string;
    };

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
      });
    }

    return res.status(200).json({
      message: 'Profile retrieved successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        gender: user.gender,
        dob: user.dob,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });

  } catch (error) {
    console.error('Profile error:', error);

    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(400).json({
        message: 'Invalid or unauthorized token',
      });
    }

    return res.status(500).json({
      message: 'Something went wrong',
    });
  }
});

export default router;