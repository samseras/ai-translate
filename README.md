# AI Translate Tool

A Vue 3 application to batch translate JSON content using Google Translate API.

## Setup

1.  Install dependencies:
    ```bash
    yarn install
    ```

2.  Start the development server and translation API:
    ```bash
    yarn start
    ```

3.  Open your browser at `http://localhost:5173`.

## Usage

1.  Paste your JSON content into the input area.
    Expected format:
    ```json
    {
      "zh": {
        "hello": "你好"
      },
      "en": {
        "hello": "Hello"
      }
    }
    ```
    Or wrapped in a `data` property:
    ```json
    {
      "data": {
        "zh": { ... },
        "en": { ... }
      }
    }
    ```

2.  Click "Start Translation".
    The tool will translate the English content (`en`) into Spanish (`es`), French (`fr`), Portuguese (`pt`), Japanese (`ja`), Korean (`ko`), and Arabic (`ar`).

3.  Once finished, the result will be displayed. You can click "Export to JS" to download the result as a `.js` file.
