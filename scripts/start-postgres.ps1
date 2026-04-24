# Este script inicia o servico local do PostgreSQL no Windows sem depender de Docker.

# Procura servicos com nome ou titulo relacionados ao PostgreSQL.
$postgresService = Get-Service *postgres* -ErrorAction SilentlyContinue |
  Sort-Object Name |
  Select-Object -First 1

# Se nao existir servico do PostgreSQL, falha com uma mensagem clara.
if (-not $postgresService) {
  Write-Error 'Nenhum servico PostgreSQL foi encontrado no Windows.'
  exit 1
}

# Se o servico ja estiver rodando, apenas informa o status.
if ($postgresService.Status -eq 'Running') {
  Write-Output "Servico PostgreSQL ja esta rodando: $($postgresService.Name)"
  exit 0
}

# Inicia o servico encontrado.
Start-Service -Name $postgresService.Name

# Aguarda o servico chegar ao estado Running antes de encerrar.
$postgresService.WaitForStatus('Running', [TimeSpan]::FromSeconds(30))

# Recarrega os dados do servico e informa o resultado final.
$postgresService.Refresh()
Write-Output "Servico PostgreSQL iniciado: $($postgresService.Name)"
