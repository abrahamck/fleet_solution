using Serilog;
using Microsoft.EntityFrameworkCore;
using AppFleetNexus.Data.Data;
using AppFleetNexus.Data.Repositories;
using AppFleetNexus.Security.Extensions;
using AppFleetNexus.Security.Tenancy;

// Configure Serilog logging
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .WriteTo.Console()
    .WriteTo.File(
        "logs/appfleet-nexus-.txt",
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 7)
    .CreateLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    // Load local overrides (gitignored) — overrides appsettings.json values locally
    builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

    // Add Serilog to the logging pipeline
    builder.Host.UseSerilog();

    // Add services to the container
    builder.Services.AddControllers();
    builder.Services.AddMemoryCache();
    builder.Services.AddFleetNexusSecurity(builder.Configuration);
    builder.Services.AddOpenApi();
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowBlazor", policy =>
        {
            policy.WithOrigins(
                    "https://fleetnexus.io",
                    "https://www.fleetnexus.io",
                    "https://localhost:7001",   // local dev
                    "http://localhost:5297",    // local blazor dev http
                    "https://localhost:7154",   // local blazor dev https
                    "http://localhost:5173",    // local react v2 dev
                    "http://localhost:4173"     // local react v2 preview
                )
                .AllowAnyMethod()
                .AllowAnyHeader()
                .AllowCredentials();
        });
    });

    // Configure database connection with RLS connection interceptor
    builder.Services.AddDbContext<FleetNexusDbContext>((sp, options) =>
    {
        var connectionString = builder.Configuration.GetConnectionString("PostgreSQL") 
            ?? throw new InvalidOperationException("Connection string 'PostgreSQL' not found.");
        
        options.UseNpgsql(connectionString)
               .AddInterceptors(sp.GetRequiredService<RlsConnectionInterceptor>());
    });

    // Register repositories
    builder.Services.AddScoped<ICarrierRepository, CarrierRepository>();

    var app = builder.Build();

    // Automatically apply pending EF Core Migrations on startup
    using (var scope = app.Services.CreateScope())
    {
        var db = scope.ServiceProvider.GetRequiredService<FleetNexusDbContext>();
        db.Database.Migrate();
    }

    // Configure the HTTP request pipeline
    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
    }

    app.UseCors("AllowBlazor");
    app.UseHttpsRedirection();
    app.UseFleetNexusSecurity();
    app.MapControllers();

    app.Run();
}
catch (Exception ex) when (ex.GetType().Name is not "HostAbortedException")
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}
