# NexaSOC
NexaSOC is a modern security operations center dashboard with integrated AI automated incident reporting.

## 1. Pulling Docker Images

To set up the environment, you will need to pull the necessary Docker images and build the local containers:

```bash
# Navigate to the dashboard directory
cd nexasoc-docker

# Build the local NexaSOC API and Dashboard images
docker-compose build

# Pull any external dependencies (if applicable)
docker-compose pull
```

## 2. Setting Up the Dashboard

The NexaSOC dashboard consists of a React frontend (served by Nginx) and a Node.js backend API Gateway. 

1. **Configure Environment Variables:**
   Make sure you have a `.env` file in the root directory (alongside `docker-compose.yml`) containing your API keys and endpoints:
   ```env
   THEHIVE_API_KEY=your_thehive_api_key
   MISP_API_KEY=your_misp_api_key
   CORTEX_API_KEY=your_cortex_api_key
   GEMINI_API_KEY=your_gemini_api_key
   # ES_URL, N8N_URL, etc., are configured in docker-compose.yml but can be overridden here
   ```

2. **Start the Services:**
   Run the following command to start the backend API, frontend dashboard, AND the n8n automation engine in detached mode:
   ```bash
   docker-compose up -d
   ```

3. **Access the Application:**
   - Frontend Dashboard: `http://localhost:3000`
   - Backend API Gateway: `http://localhost:4000`
   - n8n Automation Engine: `http://localhost:5678`

## 3. n8n Workflow Configuration

n8n is automatically started with the rest of the application and handles incident reporting workflows, parsing Wazuh alerts, enriching data via AI, and sending reports to the NexaSOC dashboard.
   
1. **Access n8n:**
   Navigate to the n8n UI at `http://localhost:5678`. (Default Login: `admin` / `strongpassword`)

2. **Verify Workflows:**
   - Go to **Workflows**. You should see the incident reporting workflows pre-loaded if you imported them previously, or you can import `patched_workflows.json` if needed.
   
3. **Configure Credentials & Nodes:**
   - The `GEMINI_API_KEY` is automatically passed from your `.env` file to n8n.
   - Verify the **Webhook URLs** inside the HTTP Request nodes to ensure they point to `http://host.docker.internal:4000/api/ai-report` (for sending AI chat summaries to the NexaSOC API).

4. **Activate the Workflow:**
   - Toggle the workflow to **Active**.
   - n8n will now automatically process incoming alerts and dispatch them to the NexaSOC dashboard.
