import "dotenv/config";
import { Agent, run, tool } from "@openai/agents";
import z from "zod";
import pg from "pg";

// PostgreSQL Database configuration
const dbConfig = {
  user: process.env.DB_USER,
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
  // Additional PostgreSQL options
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  max: 10, // Maximum number of clients in the pool
};

// Database connection
async function getConnection() {
  const { Client } = pg;

  // Debug: Log connection config (without password)
  console.log("Connecting to PostgreSQL with config:", {
    user: dbConfig.user,
    host: dbConfig.host,
    database: dbConfig.database,
    port: dbConfig.port,
    ssl: dbConfig.ssl,
  });

  const client = new Client(dbConfig);

  try {
    await client.connect();
    console.log("Successfully connected to PostgreSQL");
    return client;
  } catch (error) {
    console.error("Connection failed:", error.message);
    throw error;
  }
}

const schemaInspector = tool({
  name: "get_database_schema",
  description:
    "Retrieve table names, column names, data types, and relationships from PostgreSQL database",
  parameters: z.object({
    schema_name: z
      .string()
      .describe("Schema name (default: public)")
      .default("public"),
  }),
  async execute({ schema_name }) {
    const client = await getConnection();

    try {
      // Get all tables and their columns with detailed information
      const query = `
        SELECT 
          t.table_name,
          c.column_name,
          c.data_type,
          c.character_maximum_length,
          c.is_nullable,
          c.column_default,
          c.ordinal_position,
          CASE 
            WHEN pk.column_name IS NOT NULL THEN 'PRIMARY KEY'
            WHEN fk.column_name IS NOT NULL THEN 'FOREIGN KEY'
            WHEN uk.column_name IS NOT NULL THEN 'UNIQUE'
            ELSE NULL
          END as constraint_type,
          fk.foreign_table_name,
          fk.foreign_column_name
        FROM information_schema.tables t
        JOIN information_schema.columns c ON t.table_name = c.table_name
        LEFT JOIN (
          SELECT kcu.table_name, kcu.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu 
            ON tc.constraint_name = kcu.constraint_name
          WHERE tc.constraint_type = 'PRIMARY KEY'
            AND tc.table_schema = $1
        ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
        LEFT JOIN (
          SELECT 
            kcu.table_name, 
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu 
            ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage ccu 
            ON ccu.constraint_name = tc.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY'
            AND tc.table_schema = $1
        ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
        LEFT JOIN (
          SELECT kcu.table_name, kcu.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu 
            ON tc.constraint_name = kcu.constraint_name
          WHERE tc.constraint_type = 'UNIQUE'
            AND tc.table_schema = $1
        ) uk ON c.table_name = uk.table_name AND c.column_name = uk.column_name
        WHERE t.table_schema = $1
          AND t.table_type = 'BASE TABLE'
        ORDER BY t.table_name, c.ordinal_position;
      `;

      const result = await client.query(query, [schema_name]);
      const tableMap = {};

      result.rows.forEach((row) => {
        if (!tableMap[row.table_name]) {
          tableMap[row.table_name] = {
            name: row.table_name,
            columns: [],
          };
        }

        tableMap[row.table_name].columns.push({
          name: row.column_name,
          type: row.data_type,
          maxLength: row.character_maximum_length,
          nullable: row.is_nullable === "YES",
          default: row.column_default,
          constraint: row.constraint_type,
          foreignTable: row.foreign_table_name,
          foreignColumn: row.foreign_column_name,
          position: row.ordinal_position,
        });
      });

      const tables = Object.values(tableMap);

      return {
        tables,
        schema: schema_name,
        totalTables: tables.length,
      };
    } finally {
      await client.end();
    }
  },
});

const tableManager = tool({
  name: "manage_database_tables",
  description: "Create tables and insert sample data (use with caution)",
  parameters: z.object({
    operation: z
      .enum(["create_table", "insert_data"])
      .describe("Operation to perform"),
    sql_statement: z.string().describe("The SQL statement to execute"),
    confirm: z
      .boolean()
      .describe("Confirmation that you want to execute this operation")
      .default(false),
  }),
  async execute({ operation, sql_statement, confirm }) {
    if (!confirm) {
      return {
        error: "Operation not confirmed. Set confirm=true to proceed.",
        statement: sql_statement,
      };
    }

    const client = await getConnection();

    try {
      // Additional safety checks
      const trimmedQuery = sql_statement.trim().toLowerCase();

      if (
        operation === "create_table" &&
        !trimmedQuery.startsWith("create table")
      ) {
        return {
          error: "Invalid CREATE TABLE statement",
          statement: sql_statement,
        };
      }

      if (operation === "insert_data" && !trimmedQuery.startsWith("insert")) {
        return {
          error: "Invalid INSERT statement",
          statement: sql_statement,
        };
      }

      // Execute the statement
      const result = await client.query(sql_statement);

      return {
        success: true,
        operation,
        message: `${operation} completed successfully`,
        rowCount: result.rowCount,
        command: result.command,
      };
    } catch (error) {
      return {
        error: `PostgreSQL Error: ${error.message}`,
        detail: error.detail || "",
        hint: error.hint || "",
        statement: sql_statement,
      };
    } finally {
      await client.end();
    }
  },
});

const queryExecutor = tool({
  name: "execute_sql_query",
  description:
    "Execute SQL queries and return results (SELECT queries only for safety)",
  parameters: z.object({
    query: z.string().describe("The SQL query to execute"),
  }),
  async execute({ query }) {
    // Safety check - only allow SELECT queries
    const trimmedQuery = query.trim().toLowerCase();
    if (!trimmedQuery.startsWith("select")) {
      return {
        error: "Only SELECT queries are allowed for safety reasons",
        rows: [],
        rowCount: 0,
      };
    }

    const client = await getConnection();

    try {
      const result = await client.query(query);

      return {
        rows: result.rows,
        rowCount: result.rowCount,
        command: result.command,
        fields: result.fields?.map((field) => ({
          name: field.name,
          dataType: field.dataTypeID,
          format: field.format,
        })),
      };
    } catch (error) {
      return {
        error: `PostgreSQL Error: ${error.message}`,
        detail: error.detail || "",
        hint: error.hint || "",
        position: error.position || "",
        rows: [],
        rowCount: 0,
      };
    } finally {
      await client.end();
    }
  },
});

const queryValidator = tool({
  name: "validate_sql_syntax",
  description: "Check SQL syntax and logical correctness before execution",
  parameters: z.object({
    query: z.string().describe("The SQL query to validate"),
  }),
  async execute({ query }) {
    try {
      // Basic validation checks
      const trimmedQuery = query.trim().toLowerCase();

      // Check for dangerous operations
      const dangerousKeywords = [
        "drop",
        "delete",
        "update",
        "insert",
        "alter",
        "create",
        "truncate",
      ];
      const hasDangerousKeywords = dangerousKeywords.some((keyword) =>
        trimmedQuery.includes(keyword)
      );

      if (hasDangerousKeywords) {
        return {
          valid: false,
          message:
            "Query contains potentially dangerous operations. Only SELECT queries are recommended.",
          severity: "HIGH",
        };
      }

      // Check for basic SQL structure
      if (!trimmedQuery.startsWith("select")) {
        return {
          valid: false,
          message: "Query should start with SELECT for safety reasons",
          severity: "MEDIUM",
        };
      }

      // Try to validate syntax using PostgreSQL's EXPLAIN
      const client = await getConnection();

      try {
        // Use EXPLAIN to validate without executing
        await client.query(`EXPLAIN (FORMAT JSON) ${query}`);
        await client.end();

        return {
          valid: true,
          message: "Query syntax is valid and ready for execution",
          severity: "INFO",
        };
      } catch (error) {
        await client.end();
        return {
          valid: false,
          message: `PostgreSQL Syntax Error: ${error.message}`,
          detail: error.detail || "",
          hint: error.hint || "",
          position: error.position || "",
          severity: "HIGH",
        };
      }
    } catch (error) {
      return {
        valid: false,
        message: `Validation error: ${error.message}`,
        severity: "HIGH",
      };
    }
  },
});

const sampleDataTool = tool({
  name: "get_sample_data",
  description: "Retrieve sample rows from tables to understand data patterns",
  parameters: z.object({
    table: z.string().describe("The table name to fetch sample data from"),
    limit: z.number().describe("Number of sample rows to retrieve").default(5),
  }),
  async execute({ table, limit }) {
    const client = await getConnection();

    try {
      // Validate table name to prevent SQL injection
      const tableCheckQuery = `
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = $1
      `;

      const tableCheck = await client.query(tableCheckQuery, [table]);

      if (tableCheck.rows.length === 0) {
        return {
          error: `Table '${table}' does not exist in the public schema`,
          rows: [],
        };
      }

      // Get sample data
      const query = `SELECT * FROM "${table}" LIMIT $1`;
      const result = await client.query(query, [limit]);

      return {
        rows: result.rows,
        rowCount: result.rowCount,
        totalColumns: result.fields?.length || 0,
        columns: result.fields?.map((field) => field.name) || [],
      };
    } catch (error) {
      return {
        error: `PostgreSQL Error: ${error.message}`,
        detail: error.detail || "",
        rows: [],
      };
    } finally {
      await client.end();
    }
  },
});

const queryOptimizer = tool({
  name: "optimize_query_performance",
  description: "Suggest query optimizations and explain execution plans",
  parameters: z.object({
    query: z.string().describe("The SQL query to optimize"),
  }),
  async execute({ query }) {
    const client = await getConnection();

    try {
      // Get detailed execution plan
      const explainQuery = `EXPLAIN (ANALYZE true, BUFFERS true, FORMAT JSON) ${query}`;
      const result = await client.query(explainQuery);
      const executionPlan = result.rows[0]["QUERY PLAN"][0];

      // Analyze plan and provide suggestions
      let suggestions = [];

      function analyzeNode(node) {
        // Check for sequential scans
        if (node["Node Type"] === "Seq Scan") {
          suggestions.push(
            `Sequential scan detected on table '${node["Relation Name"]}'. Consider adding an index on frequently filtered columns.`
          );
        }

        // Check for sorts
        if (node["Node Type"] === "Sort") {
          if (node["Sort Method"] && node["Sort Method"].includes("external")) {
            suggestions.push(
              `External sort detected. Consider increasing work_mem or adding an index to avoid sorting.`
            );
          }
        }

        // Check for hash joins with large tables
        if (node["Node Type"] === "Hash Join") {
          const actualRows = node["Actual Rows"] || 0;
          if (actualRows > 10000) {
            suggestions.push(
              `Large hash join detected (${actualRows} rows). Consider optimizing join conditions or adding indexes.`
            );
          }
        }

        // Check for nested loops with high cost
        if (node["Node Type"] === "Nested Loop") {
          const actualRows = node["Actual Rows"] || 0;
          if (actualRows > 1000) {
            suggestions.push(
              `Nested loop with high row count (${actualRows}). Consider using hash or merge join instead.`
            );
          }
        }

        // Check execution time
        if (node["Actual Total Time"] && node["Actual Total Time"] > 1000) {
          suggestions.push(
            `High execution time detected (${node["Actual Total Time"]}ms). Review query structure and indexes.`
          );
        }

        // Recursively analyze child plans
        if (node["Plans"]) {
          node["Plans"].forEach(analyzeNode);
        }
      }

      analyzeNode(executionPlan);

      // Additional general suggestions
      const generalSuggestions = [
        "Ensure frequently filtered columns have appropriate indexes",
        "Consider using LIMIT when you don't need all results",
        "Use specific column names instead of SELECT *",
        "Consider partitioning for very large tables",
        "Review WHERE clause conditions for optimization opportunities",
      ];

      if (suggestions.length === 0) {
        suggestions = [
          "Query appears to be well-optimized based on execution plan",
        ];
      }

      return {
        executionPlan,
        suggestions: [...suggestions, ...generalSuggestions.slice(0, 3)],
        totalCost: executionPlan["Total Cost"],
        actualTime: executionPlan["Actual Total Time"],
        planningTime: result.rows[0]["QUERY PLAN"][0]["Planning Time"],
        executionTime: result.rows[0]["QUERY PLAN"][0]["Execution Time"],
      };
    } catch (error) {
      return {
        error: `PostgreSQL Error: ${error.message}`,
        detail: error.detail || "",
        suggestions: ["Unable to analyze query - check syntax first"],
      };
    } finally {
      await client.end();
    }
  },
});

const textToSQLAgent = new Agent({
  name: "postgresql-text-to-sql-agent",
  instructions: `
  You are an expert PostgreSQL text-to-SQL agent who converts natural language queries to optimized PostgreSQL SQL.
  
  Key guidelines:
  1. Always check the database schema first using get_database_schema to understand table structure
  2. Use PostgreSQL-specific syntax and features (e.g., proper quoting, data types, functions)
  3. Validate SQL queries before execution for safety using validate_sql_syntax
  4. For SELECT queries: Use execute_sql_query
  5. For table creation: Use manage_database_tables with operation="create_table"
  6. For data insertion: Use manage_database_tables with operation="insert_data"
  7. Use sample data to better understand data patterns when needed
  8. Provide optimized and efficient PostgreSQL queries
  9. Handle PostgreSQL-specific data types (TEXT, TIMESTAMP, JSONB, ARRAY, etc.)
  10. Use proper PostgreSQL date/time functions and operators
  11. Leverage PostgreSQL's advanced features when appropriate (CTEs, window functions, etc.)
  
  PostgreSQL-specific considerations:
  - Use double quotes for table/column names with special characters or case sensitivity
  - Use single quotes for string literals
  - Use proper PostgreSQL date functions (NOW(), CURRENT_DATE, INTERVAL, etc.)
  - Handle NULL values appropriately with COALESCE, NULLIF
  - Use PostgreSQL-specific operators (ILIKE, ANY, @>, etc.) when beneficial
  
  Table Management:
  - When user requests table creation, use manage_database_tables with operation="create_table"
  - When user requests data insertion, use manage_database_tables with operation="insert_data"
  - Always set confirm=true when executing these operations if user explicitly requests them
  
  Safety measures:
  - Use manage_database_tables only for CREATE TABLE and INSERT operations
  - Never execute DROP, DELETE, UPDATE, TRUNCATE, ALTER operations
  - Always validate queries before execution
  - Provide clear explanations of what the SQL statement does`,
  tools: [
    schemaInspector,
    tableManager,
    queryExecutor,
    queryValidator,
    sampleDataTool,
    queryOptimizer,
  ],
});

async function runner(userQuery) {
  try {
    const result = await run(textToSQLAgent, userQuery);
    console.log(`History:-`, result.history);
    console.log(`Query processed successfully:`);
    console.log(result.finalOutput);
    return result.finalOutput;
  } catch (error) {
    console.error("Error running PostgreSQL agent:", error.message);
    return null;
  }
}

// Example usage
// runner("Find all users who signed up in the last month");
// runner("Show me the top 10 users by signup date with their email addresses");
// runner("Get users whose names start with 'A' and sort by signup date");
runner(
  "In my texttosql database, I want to create a table named users with columns id as primary key, name as text, email as text, signup_date as timestamp. Please use the manage_database_tables tool to create this table with confirm=true. Then insert a few sample records using the same tool. Finally, retrieve all users who signed up in the last month and sort them by signup_date in descending order."
);

export { runner };
