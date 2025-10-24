const fs = require('fs');
const path = require('path');

const yaml = require('js-yaml');

// Merge all modular swagger files into a single swagger.yaml
function mergeSwaggerFiles() {
  console.warn('🔄 Merging modular Swagger files...\n');
  
  const swaggerDir = __dirname;
  const outputFile = path.join(swaggerDir, '..', 'swagger.yaml');
  
  try {
    // Read main.yaml
    const mainPath = path.join(swaggerDir, 'main.yaml');
    const mainContent = fs.readFileSync(mainPath, 'utf8');
    const mainSpec = yaml.load(mainContent);
    
    console.warn('✅ Loaded main.yaml');
    
    // Read only the path files that exist in this repo
    const pathFiles = [
      'auth.yaml',
      'users.yaml',
      'roles.yaml',
      'permissions.yaml',
      'mobile-logs.yaml',
      'waitlist.yaml',
      'system.yaml'
    ];
    
    const mergedPaths = {};
    
    for (const file of pathFiles) {
      const filePath = path.join(swaggerDir, 'paths', file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        const spec = yaml.load(content);
        
        if (spec.paths) {
          Object.assign(mergedPaths, spec.paths);
          console.warn(`✅ Merged paths from ${file}`);
        }
      } else {
        console.warn(`⚠️  Path file ${file} not found, skipping...`);
      }
    }
    
    // Read only the schema files that exist in this repo
    const schemaFiles = [
      'common.yaml',
      'auth.yaml',
      'users.yaml',
      'roles.yaml',
      'permissions.yaml',
      'mobile-logs.yaml',
      'waitlist.yaml',
      'system.yaml'
    ];
    
    const mergedSchemas = {};
    
    for (const file of schemaFiles) {
      const filePath = path.join(swaggerDir, 'schemas', file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        const spec = yaml.load(content);
        
        if (spec.schemas) {
          Object.assign(mergedSchemas, spec.schemas);
          console.warn(`✅ Merged schemas from ${file}`);
        }
      } else {
        console.warn(`⚠️  Schema file ${file} not found, skipping...`);
      }
    }
    
    // Read components file
    const componentsPath = path.join(swaggerDir, 'components', 'common.yaml');
    let mergedComponents = {};
    
    if (fs.existsSync(componentsPath)) {
      const content = fs.readFileSync(componentsPath, 'utf8');
      const spec = yaml.load(content);
      
      if (spec.components) {
        mergedComponents = spec.components;
        console.warn('✅ Loaded components from common.yaml');
      }
    } else {
      console.warn('⚠️  Components file not found, using defaults...');
      mergedComponents = {
        securitySchemes: {
          BearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'JWT Access Token from AWS Cognito'
          }
        }
      };
    }
    
    // Merge all components
    mergedComponents.schemas = mergedSchemas;
    
    // Create dynamic server URL
    const port = process.env.PORT || 5000;
    const host = process.env.HOST || 'localhost';
    const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
    const baseUrl = process.env.BASE_URL || `${protocol}://${host}:${port}`;
    
    // Create the final merged specification
    const mergedSpec = {
      ...mainSpec,
      servers: [
        {
          url: baseUrl,
          description: process.env.NODE_ENV === 'production' ? 'Production server' : 'Development server'
        }
      ],
      paths: mergedPaths,
      components: mergedComponents
    };
    
    // Write the merged file
    const yamlContent = yaml.dump(mergedSpec, {
      indent: 2,
      lineWidth: 120,
      noRefs: true
    });
    
    fs.writeFileSync(outputFile, yamlContent);
    
    console.warn(`\n🎉 Successfully merged Swagger files!`);
    console.warn(`📄 Output file: ${outputFile}`);
    console.warn(`📊 Statistics:`);
    console.warn(`   - Paths: ${Object.keys(mergedPaths).length}`);
    console.warn(`   - Schemas: ${Object.keys(mergedSchemas).length}`);
    console.warn(`   - Components: ${Object.keys(mergedComponents).length}`);
    
  } catch (error) {
    console.error('❌ Error merging Swagger files:', error.message);
    process.exit(1);
  }
}

// Run the merge
mergeSwaggerFiles();
