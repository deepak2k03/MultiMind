# MultiMind - AI Model Comparison Platform

A Next.js application that allows users to compare responses from multiple AI models simultaneously using OpenRouter. Features include a responsive UI and real-time streaming responses.

## Features

- **Multi-Model Comparison**: Compare responses from GPT-5, Claude Sonnet 4, Gemini 2.5 Pro, and DeepSeek R1
- **Real-time Streaming**: View responses as they're generated in real-time
- **Responsive Design**: Works on all device sizes
- **Best Response Selection**: Mark and track the best AI response
- **Copy Functionality**: Copy any AI response to clipboard
- **API Key Management**: Securely store your OpenRouter API key in localStorage

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Styling**: Tailwind CSS 4
- **AI Integration**: OpenRouter API
- **State Management**: React Hooks

## Prerequisites

- Node.js 18+ 
- OpenRouter API key

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <your-repo-url>
cd multimind
npm install
```

### 2. Environment Variables

Create a `.env.local` file in the root directory:

```env
# OpenRouter API Key (optional - can also be entered in the UI)
OPENROUTER_API_KEY=your_openrouter_api_key
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Configure API Key**: Enter your OpenRouter API key in the header (or set it in environment variables)
2. **Select Models**: Choose which AI models to compare (1-4 models)
3. **Send Prompts**: Type your question and send to all selected models
4. **Compare Responses**: View responses side-by-side in real-time
5. **Mark Best**: Select the best response for reference
6. **Copy Responses**: Copy any AI response to clipboard

## API Endpoints

- `POST /api/chat`: Proxy requests to OpenRouter API

## Project Structure

```
src/
├── app/                    # Next.js app router pages
│   ├── api/              # API routes
│   └── layout.tsx        # Root layout
├── components/            # React components
│   └── ComparePlayground.tsx  # Main comparison interface
└── lib/                   # Utility libraries
    └── models.ts         # AI model definitions
```

## Troubleshooting

### Common Issues

1. **"Missing OPENROUTER_API_KEY"**: Ensure your API key is correctly set in the UI or `.env.local`
2. **Authentication errors**: Check your OpenRouter API key is valid
3. **Model access errors**: Ensure you have sufficient credits for the models you want to use

### OpenRouter Setup

1. Get your API key from [OpenRouter](https://openrouter.ai)
2. For GPT-5 access, add your OpenAI API key in OpenRouter integrations
3. Ensure you have sufficient credits for the models you want to use

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is licensed under the MIT License.
