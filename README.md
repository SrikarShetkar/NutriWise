# NutriWise – Full-Stack Nutrition & Budget Planning Platform

## Overview
NutriWise is a full-stack web application that generates personalized meal plans based on a user's BMI, calorie requirements, and budget. It helps users make healthier and cost-effective food choices while simplifying grocery planning.

## Features
- Personalized meal recommendations
- BMI and daily calorie analysis
- Budget-based meal planning
- Responsive user interface
- RESTful backend APIs
- Secure data storage

## Tech Stack

The frontend uses React and Vite. The Express backend stores records in SQLite.

## Installation

Run `npm ci` in each of `backend` and `frontend`. In the backend, copy `.env.example` to `.env` and set JWT_SECRET to a unique random value generated with `openssl rand -hex 32`. Set ALLOWED_ORIGINS to the actual frontend origin. The server rejects a missing signing secret.

Run `npm run seed` in the backend to load foods, then `npm start`. Run `npm run dev` in the frontend. Run `npm test` in the backend to check account policy.

To provision a first administrator, set DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD (12 or more characters) for one startup and then remove them. Existing databases retain their accounts. Back up existing data before updating and reset any previously shared administrator credentials. Rotating JWT_SECRET ends existing sessions.

## Future Improvements
- AI-powered meal recommendations
- Barcode-based food scanning
- Nutrition analytics dashboard
- Multi-language support
- Mobile application

## Contributors
- Srikar Shetkar

## Author

**Srikar Shetkar**

- LinkedIn: https://linkedin.com/in/srikar-shetkar0725
- GitHub: https://github.com/SrikarShetkar
